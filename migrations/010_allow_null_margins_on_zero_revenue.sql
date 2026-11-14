-- Migration: 010_allow_null_margins_on_zero_revenue
-- Up Migration: Allow NULL margin and markup percentages on zero revenue/cost, update immutability trigger

-- 1. Alter quotation_versions table to allow NULL true_gross_margin_percent and true_markup_percent
ALTER TABLE quotation_versions ALTER COLUMN true_gross_margin_percent DROP NOT NULL;
ALTER TABLE quotation_versions ALTER COLUMN true_markup_percent DROP NOT NULL;

-- 2. Alter quotation_line_items table to allow NULL gross_margin_percent and markup_percent
ALTER TABLE quotation_line_items ALTER COLUMN gross_margin_percent DROP NOT NULL;
ALTER TABLE quotation_line_items ALTER COLUMN markup_percent DROP NOT NULL;

-- 3. Update enforce_quotation_version_immutability to handle NULL margins with IS DISTINCT FROM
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
                (NEW.true_gross_margin_percent IS DISTINCT FROM OLD.true_gross_margin_percent) OR
                (NEW.true_markup_percent IS DISTINCT FROM OLD.true_markup_percent) OR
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
