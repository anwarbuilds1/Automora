-- Migration: 009_harden_quotation_immutability
-- Up Migration: Hardened Quotation Line Item Immutability Trigger, Version Immutability Repair, Item Type Constraints, and Approval Permissions

-- ============================================================================
-- 1. ADD 'FABRICATION' TO QUOTATION LINE ITEM TYPE CONSTRAINT (LOW-01)
-- ============================================================================
ALTER TABLE quotation_line_items DROP CONSTRAINT IF EXISTS chk_quotation_items_item_type;
ALTER TABLE quotation_line_items ADD CONSTRAINT chk_quotation_items_item_type
    CHECK (item_type IN ('PRODUCT', 'SERVICE', 'BUYOUT', 'CUSTOM', 'FABRICATION'));

-- ============================================================================
-- 2. REPAIR ENFORCE_QUOTATION_VERSION_IMMUTABILITY (CRIT-02, HIGH-01)
-- ============================================================================
CREATE OR REPLACE FUNCTION enforce_quotation_version_immutability()
RETURNS TRIGGER AS $$
BEGIN
    IF OLD.status IN ('APPROVED', 'SENT', 'SUPERSEDED', 'WON', 'LOST') THEN
        IF TG_OP = 'DELETE' THEN
            RAISE EXCEPTION 'Cannot delete quotation version % with status %: Version is permanently immutable.', OLD.id, OLD.status;
        ELSIF TG_OP = 'UPDATE' THEN
            -- Prevent reverting locked versions back to editable states
            IF NEW.status IN ('DRAFT', 'UNDER_REVIEW') THEN
                RAISE EXCEPTION 'Cannot revert locked quotation version % from status % to %', OLD.id, OLD.status, NEW.status;
            END IF;

            -- Terminal states cannot be changed to another status
            IF OLD.status IN ('SUPERSEDED', 'WON', 'LOST') AND NEW.status <> OLD.status THEN
                RAISE EXCEPTION 'Cannot change status of terminal quotation version % (current status %)', OLD.id, OLD.status;
            END IF;

            -- Unconditional check: no financial, commercial, or technical fields may change once locked
            IF (
                NEW.base_subtotal <> OLD.base_subtotal OR
                NEW.optional_items_subtotal <> OLD.optional_items_subtotal OR
                NEW.base_taxes <> OLD.base_taxes OR
                NEW.optional_items_taxes <> OLD.optional_items_taxes OR
                NEW.base_grand_total <> OLD.base_grand_total OR
                NEW.combined_indicative_total <> OLD.combined_indicative_total OR
                NEW.total_cost <> OLD.total_cost OR
                NEW.true_gross_profit <> OLD.true_gross_profit OR
                NEW.true_gross_margin_percent <> OLD.true_gross_margin_percent OR
                NEW.true_markup_percent <> OLD.true_markup_percent OR
                NEW.currency <> OLD.currency OR
                NEW.exchange_rate <> OLD.exchange_rate OR
                NEW.exchange_rate_buffer_percent <> OLD.exchange_rate_buffer_percent OR
                NEW.pricing_mode <> OLD.pricing_mode OR
                NEW.tax_treatment <> OLD.tax_treatment OR
                NEW.target_gross_margin_percent <> OLD.target_gross_margin_percent OR
                NEW.target_markup_percent <> OLD.target_markup_percent OR
                NEW.project_discount_percent <> OLD.project_discount_percent OR
                NEW.project_discount_amount <> OLD.project_discount_amount OR
                NEW.outbound_freight <> OLD.outbound_freight OR
                NEW.validity_days <> OLD.validity_days OR
                NEW.valid_until <> OLD.valid_until OR
                (NEW.payment_terms IS DISTINCT FROM OLD.payment_terms) OR
                (NEW.delivery_terms IS DISTINCT FROM OLD.delivery_terms) OR
                (NEW.warranty_terms IS DISTINCT FROM OLD.warranty_terms) OR
                (NEW.technical_scope_snapshot IS DISTINCT FROM OLD.technical_scope_snapshot) OR
                (NEW.commercial_terms_snapshot IS DISTINCT FROM OLD.commercial_terms_snapshot) OR
                (NEW.financial_calculation_snapshot IS DISTINCT FROM OLD.financial_calculation_snapshot) OR
                NEW.version_number <> OLD.version_number OR
                NEW.quotation_id <> OLD.quotation_id OR
                NEW.organization_id <> OLD.organization_id
            ) THEN
                RAISE EXCEPTION 'Cannot modify financial, technical, or commercial attributes on locked quotation version % (status %)', OLD.id, OLD.status;
            END IF;
        END IF;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- 3. CREATE ENFORCE_QUOTATION_LINE_ITEM_IMMUTABILITY TRIGGER (CRIT-01)
-- ============================================================================
CREATE OR REPLACE FUNCTION enforce_quotation_line_item_immutability()
RETURNS TRIGGER AS $$
DECLARE
    v_version_status VARCHAR(50);
    v_target_version_status VARCHAR(50);
    v_parent_ver UUID;
BEGIN
    IF TG_OP = 'INSERT' THEN
        SELECT status INTO v_version_status
        FROM quotation_versions
        WHERE id = NEW.quotation_version_id AND organization_id = NEW.organization_id;

        IF v_version_status IS NULL THEN
            RAISE EXCEPTION 'Target quotation version % not found in tenant', NEW.quotation_version_id;
        END IF;

        IF v_version_status IN ('APPROVED', 'SENT', 'SUPERSEDED', 'WON', 'LOST') THEN
            RAISE EXCEPTION 'Cannot insert line item into locked quotation version % (status %)', NEW.quotation_version_id, v_version_status;
        END IF;

        IF NEW.parent_item_id IS NOT NULL THEN
            SELECT quotation_version_id INTO v_parent_ver
            FROM quotation_line_items
            WHERE id = NEW.parent_item_id AND organization_id = NEW.organization_id;

            IF v_parent_ver IS NOT NULL AND v_parent_ver <> NEW.quotation_version_id THEN
                RAISE EXCEPTION 'Parent line item % belongs to different quotation version', NEW.parent_item_id;
            END IF;
        END IF;

        RETURN NEW;

    ELSIF TG_OP = 'DELETE' THEN
        SELECT status INTO v_version_status
        FROM quotation_versions
        WHERE id = OLD.quotation_version_id AND organization_id = OLD.organization_id;

        IF v_version_status IN ('APPROVED', 'SENT', 'SUPERSEDED', 'WON', 'LOST') THEN
            RAISE EXCEPTION 'Cannot delete line item from locked quotation version % (status %)', OLD.quotation_version_id, v_version_status;
        END IF;

        RETURN OLD;

    ELSIF TG_OP = 'UPDATE' THEN
        IF NEW.organization_id <> OLD.organization_id THEN
            RAISE EXCEPTION 'Cannot reassign line item organization_id';
        END IF;

        SELECT status INTO v_version_status
        FROM quotation_versions
        WHERE id = OLD.quotation_version_id AND organization_id = OLD.organization_id;

        IF v_version_status IN ('APPROVED', 'SENT', 'SUPERSEDED', 'WON', 'LOST') THEN
            RAISE EXCEPTION 'Cannot update line item belonging to locked quotation version % (status %)', OLD.quotation_version_id, v_version_status;
        END IF;

        IF NEW.quotation_version_id <> OLD.quotation_version_id THEN
            SELECT status INTO v_target_version_status
            FROM quotation_versions
            WHERE id = NEW.quotation_version_id AND organization_id = NEW.organization_id;

            IF v_target_version_status IN ('APPROVED', 'SENT', 'SUPERSEDED', 'WON', 'LOST') THEN
                RAISE EXCEPTION 'Cannot move line item into locked quotation version % (status %)', NEW.quotation_version_id, v_target_version_status;
            END IF;
        END IF;

        IF NEW.parent_item_id IS NOT NULL THEN
            SELECT quotation_version_id INTO v_parent_ver
            FROM quotation_line_items
            WHERE id = NEW.parent_item_id AND organization_id = NEW.organization_id;

            IF v_parent_ver IS NOT NULL AND v_parent_ver <> NEW.quotation_version_id THEN
                RAISE EXCEPTION 'Parent line item % belongs to different quotation version', NEW.parent_item_id;
            END IF;
        END IF;

        RETURN NEW;
    END IF;

    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_enforce_quotation_line_item_immutability ON quotation_line_items;
CREATE TRIGGER trg_enforce_quotation_line_item_immutability
    BEFORE INSERT OR UPDATE OR DELETE ON quotation_line_items
    FOR EACH ROW
    EXECUTE FUNCTION enforce_quotation_line_item_immutability();

-- ============================================================================
-- 4. SEED APPROVE PERMISSION (HIGH-02)
-- ============================================================================
INSERT INTO permissions (code, name, description, category) VALUES
    ('quotation:approve', 'Approve Quotations', 'Authorize and approve draft quotation proposals', 'QUOTATION')
ON CONFLICT (code) DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.code IN ('ORG_ADMIN', 'MANAGING_DIRECTOR', 'SALES_MANAGER')
  AND r.is_system = true
  AND p.code = 'quotation:approve'
ON CONFLICT DO NOTHING;
