-- Migration: 009_harden_quotation_immutability
-- Down Migration: Revert Line Item Trigger, Restore Version Immutability, Revert Permissions & Constraint

-- 1. Remove quotation:approve Permission
DELETE FROM role_permissions WHERE permission_id IN (
    SELECT id FROM permissions WHERE code = 'quotation:approve'
);
DELETE FROM permissions WHERE code = 'quotation:approve';

-- 2. Drop Line Item Immutability Trigger & Function
DROP TRIGGER IF EXISTS trg_enforce_quotation_line_item_immutability ON quotation_line_items;
DROP FUNCTION IF EXISTS enforce_quotation_line_item_immutability();

-- 3. Restore Migration 008 Version Immutability Trigger Function
CREATE OR REPLACE FUNCTION enforce_quotation_version_immutability()
RETURNS TRIGGER AS $$
BEGIN
    IF OLD.status IN ('APPROVED', 'SENT', 'SUPERSEDED', 'WON', 'LOST') THEN
        IF TG_OP = 'DELETE' THEN
            RAISE EXCEPTION 'Cannot delete quotation version % with status %: Version is permanently immutable.', OLD.id, OLD.status;
        ELSIF TG_OP = 'UPDATE' THEN
            IF NEW.status = OLD.status AND (
                NEW.base_grand_total <> OLD.base_grand_total OR
                NEW.total_cost <> OLD.total_cost OR
                NEW.currency <> OLD.currency OR
                NEW.financial_calculation_snapshot <> OLD.financial_calculation_snapshot OR
                NEW.commercial_terms_snapshot <> OLD.commercial_terms_snapshot
            ) THEN
                RAISE EXCEPTION 'Cannot modify financial or commercial values on locked quotation version % (status %)', OLD.id, OLD.status;
            END IF;
        END IF;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 4. Revert Item Type Constraint to Exclude FABRICATION
ALTER TABLE quotation_line_items DISABLE ROW LEVEL SECURITY;
UPDATE quotation_line_items SET item_type = 'CUSTOM' WHERE item_type = 'FABRICATION';
ALTER TABLE quotation_line_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE quotation_line_items FORCE ROW LEVEL SECURITY;

ALTER TABLE quotation_line_items DROP CONSTRAINT IF EXISTS chk_quotation_items_item_type;
ALTER TABLE quotation_line_items ADD CONSTRAINT chk_quotation_items_item_type
    CHECK (item_type IN ('PRODUCT', 'SERVICE', 'BUYOUT', 'CUSTOM'));
