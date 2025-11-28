# Fix Employee-User Links - Safety Guide

## ⚠️ Important Safety Information

This script and the UI updates are designed to be **safe** and **non-destructive**. Here's what you need to know:

## What Won't Break

### ✅ Safe Operations:
1. **Linking new employees** - If an employee has NO user linked, linking one is safe
2. **Linking users with no existing link** - If a user has NO employee linked, linking is safe
3. **Score cards remain intact** - Score cards are linked to `employee_id`, not `user_id`, so they won't be affected
4. **Evaluations remain intact** - Evaluations are linked to score cards, which are linked to employees

## What Could Cause Issues

### ⚠️ Potential Conflicts:
1. **User already linked to different employee** - The script will SKIP these to prevent conflicts
2. **Employee already has a user linked** - The script will SKIP these to preserve existing links
3. **Manual override via UI** - If you manually change a link that's already working, it could affect:
   - User's ability to see their score cards
   - User's ability to see their evaluations
   - Manager's ability to see team member data

## How to Use Safely

### Option 1: Use the Script (Recommended for Bulk Fixes)

**Step 1: Preview Changes (SAFE - No Database Changes)**
```bash
python scripts/fix_employee_user_links.py --dry-run
```

This will show you:
- Which employees would be linked
- Which employees would be skipped (already linked)
- Any warnings about existing data

**Step 2: Review the Output**
- Check if the links make sense
- Verify no conflicts
- Note any warnings

**Step 3: Apply Changes (Only if Preview Looks Good)**
```bash
python scripts/fix_employee_user_links.py --apply
```

### Option 2: Manual Fix via UI (Recommended for Individual Fixes)

**Steps:**
1. Go to HR Management → Employees
2. Find the employee that needs linking
3. Click "Edit"
4. Select the correct user from "Linked User Account" dropdown
5. Click "Save"

**Before Saving, Verify:**
- The user email matches the employee email (recommended)
- The user doesn't already have a different employee linked
- The employee doesn't already have a different user linked

## What Happens When You Link

### When a user is linked to an employee:
1. ✅ User can now log in and see their score cards
2. ✅ User can see their evaluations
3. ✅ User can access employee-specific features
4. ✅ Score cards remain linked to the employee (not affected)
5. ✅ Evaluations remain linked to score cards (not affected)

### When you UNLINK a user:
1. ⚠️ User will lose access to their score cards
2. ⚠️ User will lose access to their evaluations
3. ⚠️ User will lose employee-specific features
4. ✅ Score cards remain in database (still linked to employee)
5. ✅ Evaluations remain in database (still linked to score cards)

## Rollback Plan

If something goes wrong:

### Option 1: Unlink via UI
1. Go to HR Management → Employees
2. Edit the employee
3. Set "Linked User Account" to "None"
4. Save

### Option 2: Database Query (Advanced)
```sql
-- Unlink a specific user
UPDATE users SET employee_id = NULL WHERE id = <user_id>;

-- Unlink all users from an employee
UPDATE users SET employee_id = NULL WHERE employee_id = <employee_id>;
```

## Testing Checklist

After linking, test:
- [ ] User can log in successfully
- [ ] User can see their score cards (if any exist)
- [ ] User can see their evaluations (if any exist)
- [ ] Manager can see the employee in their team
- [ ] HR can see the employee-user link in employee details

## Common Scenarios

### Scenario 1: New Employee, No User Yet
**Action:** Create user first, then create employee and link them
**Risk:** None - fresh link

### Scenario 2: Employee Exists, User Exists, Not Linked
**Action:** Use script or UI to link them
**Risk:** Low - no existing link to conflict

### Scenario 3: Employee Has Score Cards, User Not Linked
**Action:** Link user to employee
**Risk:** Low - score cards are linked to employee, not user
**Result:** User will now be able to see their score cards

### Scenario 4: User Already Linked to Different Employee
**Action:** Script will SKIP this. Manual review needed.
**Risk:** Medium - changing could break existing setup
**Recommendation:** Verify which link is correct before changing

## Need Help?

If you encounter issues:
1. Check the script output for warnings
2. Verify employee and user emails match
3. Check if user/employee already has a link
4. Review the database directly if needed

