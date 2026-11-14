-- Migration: 010_allow_null_margins_on_zero_revenue
-- Down Migration: Revert nullable margin/markup columns to NOT NULL and restore Migration 009 trigger

-- 1. Restore NOT NULL on quotation_versions
ALTER TABLE quotation_versions DISABLE ROW LEVEL SECURITY;
UPDATE quotation_versions SET true_gross_margin_percent = 0.00 WHERE true_gross_margin_percent IS NULL;
UPDATE quotation_versions SET true_markup_percent = 0.00 WHERE true_markup_percent IS NULL;
ALTER TABLE quotation_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE quotation_versions FORCE ROW LEVEL SECURITY;

ALTER TABLE quotation_versions ALTER COLUMN true_gross_margin_percent SET NOT NULL;
ALTER TABLE quotation_versions ALTER COLUMN true_markup_percent SET NOT NULL;

-- 2. Restore NOT NULL on quotation_line_items
ALTER TABLE quotation_line_items DISABLE ROW LEVEL SECURITY;
UPDATE quotation_line_items SET gross_margin_percent = 0.00 WHERE gross_margin_percent IS NULL;
UPDATE quotation_line_items SET markup_percent = 0.00 WHERE markup_percent IS NULL;
ALTER TABLE quotation_line_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE quotation_line_items FORCE ROW LEVEL SECURITY;

ALTER TABLE quotation_line_items ALTER COLUMN gross_margin_percent SET NOT NULL;
ALTER TABLE quotation_line_items ALTER COLUMN markup_percent SET NOT NULL;

-- 3. Restore Migration 009 enforce_quotation_version_immutability
CREATE OR REPLACE FUNCTION enforce_quotation_version_immutability()
RETURNS TRIGGER AS $$
BEGIN
    IF OLD.status IN ('APPROVED', 'SENT', 'SUPERSEDED', 'WON', 'LOST') THEN
        IF TG_OP = 'DELETE' THEN
            RAISE EXCEPTION 'Cannot delete quotation version % with status %: Version is permanently immutable.', OLD.id, OLD.status;
        ELSIF TG_OP = 'UPDATE' THEN
            IF NEW.status IN ('DRAFT', 'UNDER_REVIEW') THEN
                RAISE EXCEPTION 'Cannot revert locked quotation version % from status % to %', OLD.id, OLD.status, NEW.status;
            END IF;

            IF OLD.status IN ('SUPERSEDED', 'WON', 'LOST') AND NEW.status <> OLD.status THEN
                RAISE EXCEPTION 'Cannot change status of terminal quotation version % (current status %)', OLD.id, OLD.status;
            END IF;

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
