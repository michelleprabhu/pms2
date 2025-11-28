# Score Card System - Complete Flow & Logic Overview

## 📋 Table of Contents
1. [Database Schema](#database-schema)
2. [Score Card Statuses & Workflow](#score-card-statuses--workflow)
3. [Weightage System Logic](#weightage-system-logic)
4. [Planning Phase Flow](#planning-phase-flow)
5. [Acceptance Phase Flow](#acceptance-phase-flow)
6. [Evaluation Phase Flow](#evaluation-phase-flow)
7. [Role-Based Capabilities](#role-based-capabilities)
8. [Buttons & UI Elements by Role](#buttons--ui-elements-by-role)
9. [API Endpoints](#api-endpoints)
10. [Validation Logic](#validation-logic)
11. [Issues & Inconsistencies Found](#issues--inconsistencies-found)

---

## Database Schema

### ScoreCard Model
```python
- id: Primary Key
- employee_id: Foreign Key → employees.id
- review_period_id: Foreign Key → review_periods.id
- status: String(50), default='planning'
- overall_rating: Float (nullable)
- goals_weightage: Integer, default=60 (HR-set, cannot be changed by Manager/Employee)
- competencies_weightage: Integer, default=25 (HR-set)
- values_weightage: Integer, default=15 (HR-set)
- approval_history: JSON (tracks acceptance/rejection history)
- created_by, updated_by: Foreign Keys → users.id
- created_at, updated_at, deleted_at: Timestamps
```

**Unique Constraint:** One score card per employee per review period

### Goal Model
```python
- id: Primary Key
- score_card_id: Foreign Key → score_cards.id
- goal_name: String(255)
- description: Text
- success_criteria: Text
- weight: Integer (percentage, e.g., 30 = 30%)
- added_by_role: String(20) - 'HR', 'Manager', 'Employee'
- added_by_user_id: Foreign Key → users.id
- status: String(50), default='active' (can be 'active', 'accepted', 'rejected')
- start_date, end_date, deadline_date: Date fields
- created_by, updated_by: Foreign Keys
- deleted_at: Soft delete timestamp
```

### ScoreCardCompetency & ScoreCardValue
Similar structure to Goals, linked to score cards with weightage tracking.

---

## Score Card Statuses & Workflow

### Status Values (from code analysis):
1. **`'planning'`** - Initial state when score card is created
2. **`'Plan Started'`** - Alternative planning status
3. **`'Planning in Progress'`** - Alternative planning status
4. **`'pending_acceptance'`** - Sent to employee for acceptance
5. **`'Pending Employee Acceptance'`** - Alternative pending acceptance status
6. **`'Accepted'`** - Employee accepted the score card
7. **`'Rejected'`** - Employee rejected the score card
8. **`'active'`** - Score card is active (post-acceptance)
9. **`'completed'`** - Evaluation completed
10. **`'finalized'`** - Score card finalized

### Workflow States:
```
1. PLANNING PHASE
   Status: 'planning', 'Plan Started', 'Planning in Progress'
   → HR/Manager/Employee can add goals, competencies, values
   → HR can send for employee acceptance

2. PENDING ACCEPTANCE PHASE
   Status: 'pending_acceptance', 'Pending Employee Acceptance'
   → Employee can accept or reject
   → If rejected, goes back to planning

3. ACCEPTED PHASE
   Status: 'Accepted'
   → Score card is locked for planning
   → Evaluation can begin

4. EVALUATION PHASE
   Status: 'active' (during evaluation)
   → Employee self-evaluation
   → Manager evaluation
   → HR review

5. COMPLETED PHASE
   Status: 'completed', 'finalized'
   → No further edits allowed
```

---

## Weightage System Logic

### Fixed Weightage System (HR-Level Decision)
**CRITICAL RULE:** Goals + Competencies + Values = 100% (set by HR, cannot be changed by Manager/Employee)

### Category Weightages (HR-Set):
- **Goals Weightage:** Default 60% (set by HR, e.g., `goals_weightage = 60`)
- **Competencies Weightage:** Default 25% (set by HR)
- **Values Weightage:** Default 15% (set by HR)

### Individual Item Weightages:
- **Individual Goals:** Must sum to `goals_weightage` (e.g., if HR set 60%, all goals must sum to 60%)
- **Individual Competencies:** Must sum to `competencies_weightage` (e.g., 25%)
- **Individual Values:** Must sum to `values_weightage` (e.g., 15%)

### Who Can Edit What:

#### ✅ HR Can Edit:
- Category weightages (Goals %, Competencies %, Values %) - **ONLY HR**
- Individual goal weights (must sum to HR-set goals_weightage)
- Individual competency weights (must sum to HR-set competencies_weightage)
- Individual value weights (must sum to HR-set values_weightage)
- Add/remove goals, competencies, values
- Approve/reject Manager/Employee goals

#### ✅ Manager Can Edit:
- **Individual goal weights** (must sum to HR-set `goals_weightage`, NOT 100%)
- Add/remove goals (from library or custom)
- Add/remove competencies
- Add/remove values
- Edit their own goals
- Accept/reject Employee goals

#### ❌ Manager CANNOT Edit:
- Category weightages (60% goals, 25% competencies, 15% values) - **READ-ONLY**
- Goals after employee has been notified
- Another manager's score cards (only their own team)

#### ✅ Employee Can Edit:
- **Individual goal weights** (must sum to HR-set `goals_weightage`)
- Add/remove goals (from library or custom)
- Add/remove competencies
- Add/remove values
- Edit their own goals

#### ❌ Employee CANNOT Edit:
- Category weightages - **READ-ONLY**
- Goals after acceptance phase

---

## Planning Phase Flow

### HR Planning Phase (`/score-card-details?id=X`)

**Status Check:** `isPlanningPhase()` returns true if status is:
- `'planning'`
- `'Plan Started'`
- `'Planning in Progress'`
- `'Pending Employee Acceptance'`
- `'pending_acceptance'`

**HR Capabilities:**
1. **Edit Category Weightages:**
   - Sliders for Goals %, Competencies %, Values %
   - Must sum to 100%
   - Auto-adjusts other sliders to maintain 100%
   - "Save Weightage" button to persist changes

2. **Add Goals:**
   - "Add Goal" button (visible during planning phase)
   - Can select from library or create custom
   - Must set weight (individual goal weight)
   - Goal `added_by_role = 'HR'`

3. **Add Competencies:**
   - "Add Competency" button (visible during planning phase)
   - Can select from library or create custom
   - Positioned to the left of Competencies Weightage badge

4. **Add Values:**
   - "Add Value" button (visible during planning phase)
   - Can select from library or create custom
   - Positioned to the left of Values Weightage badge

5. **Approve/Reject Manager/Employee Goals:**
   - "Accept" / "Reject" buttons for goals added by Manager or Employee
   - Updates goal `status` to 'accepted' or 'rejected'
   - Auto-generates planning comment: "HR accepted/rejected goal for [employee]: [goal name]"

6. **Send for Employee Acceptance:**
   - "Send for Employee Acceptance" button
   - **Validation:** 
     - `totalGoalWeight === goalsWeightage` (e.g., 60%)
     - `totalWeightage === 100%` (Goals + Competencies + Values)
   - Updates status to `'pending_acceptance'`
   - Creates notification for employee
   - Button shows progress: `(current/goalsWeightage% goals)`

7. **Planning Discussion:**
   - Always visible (no `*ngIf` condition)
   - Shows all planning comments
   - Auto-comments generated when:
     - HR adds goal: "HR added - goal for [employee]: [goal name]"
     - HR adds competency: "HR added - competency for [employee]: [competency name]"
     - HR adds value: "HR added - value for [employee]: [value name]"
     - HR accepts/rejects goal: "HR accepted/rejected goal for [employee]: [goal name]"

### Manager Planning Phase (`/manager-score-card-details?id=X`)

**Status Check:** Same as HR (`isPlanningPhase()`)

**Manager Capabilities:**
1. **View Category Weightages:**
   - **READ-ONLY** display (no sliders)
   - Shows HR-set values: Goals %, Competencies %, Values %
   - Displayed as progress bars (like employee profile)

2. **Add Goals:**
   - "Add Goal" button (visible during planning phase)
   - Can select from library or create custom
   - Must set weight (individual goal weight)
   - Goal `added_by_role = 'Manager'`
   - **Validation:** Total goal weights must equal HR-set `goalsWeightage` (e.g., 60%)

3. **Edit Goals:**
   - "Edit" button for Manager's own goals
   - Opens edit modal (similar to add goal modal)
   - Updates goal via PUT `/api/goals/<goal_id>`
   - Auto-generates comment: "Manager updated - goal for [employee]: [goal name]"

4. **Delete Goals:**
   - "Delete" button for Manager's own goals
   - Soft deletes goal

5. **Accept/Reject Employee Goals:**
   - "Accept" / "Reject" buttons for Employee goals
   - Updates goal `status`

6. **Add Competencies:**
   - "Add Competency" button (visible during planning phase)
   - Positioned to the left of Competencies Weightage badge

7. **Add Values:**
   - "Add Value" button (visible during planning phase)
   - Positioned to the left of Values Weightage badge

8. **Save and Notify:**
   - "Save and Notify" button
   - **Validation:**
     - `totalGoalWeight === goalsWeightage` (HR-set value, e.g., 60%)
     - `isPlanningPhase() === true`
   - Button shows progress: `(current/goalsWeightage% goals)`
   - **TODO:** Implement actual API call to save and notify employee

9. **Planning Discussion:**
   - Always visible (no `*ngIf` condition)
   - Auto-comments generated when:
     - Manager adds goal: "Manager added - goal for [employee]: [goal name]"
     - Manager updates goal: "Manager updated - goal for [employee]: [goal name]"
     - Manager adds competency: "Manager added - competency for [employee]: [competency name]"
     - Manager adds value: "Manager added - value for [employee]: [value name]"

### Employee Planning Phase (`/employee-score-card-details?periodId=X`)

**Status Check:** `isPlanningPhase()` returns true if status is:
- `'planning'`
- `'Plan Started'`
- `'Planning in Progress'`

**Employee Capabilities:**
1. **View Category Weightages:**
   - **READ-ONLY** display (no sliders)
   - Shows HR-set values as progress bars

2. **Add Goals:**
   - "Add Goal" button (visible during planning phase)
   - Can select from library or create custom
   - Must set weight (individual goal weight)
   - Goal `added_by_role = 'Employee'`
   - **Validation:** Total goal weights must equal HR-set `goalsWeightage`

3. **Edit Goals:**
   - "Edit" button for Employee's own goals
   - Opens edit modal

4. **Delete Goals:**
   - "Delete" button for Employee's own goals

5. **Add Competencies:**
   - "Add Competency" button (visible during planning phase)

6. **Add Values:**
   - "Add Value" button (visible during planning phase)

7. **Save and Notify:**
   - "Save and Notify" button
   - **Validation:** `totalWeightage === 100%` (all categories)
   - **TODO:** Implement actual API call

8. **Planning Discussion:**
   - Visible during planning phase (`*ngIf="isPlanningPhase()"`)
   - Auto-comments generated when Employee adds/updates items

---

## Acceptance Phase Flow

### Employee Acceptance (`/employee-score-card-details?periodId=X`)

**Status Check:** `isPendingAcceptance()` returns true if status is:
- `'pending_acceptance'`
- `'Pending Employee Acceptance'`

**UI Elements:**
- "Accept Plan" button (green, `btn-success`)
- "Reject Plan" button (red, `btn-danger`)
- Message: "Please review the goals and accept or reject the plan."

**Accept Flow:**
1. Employee clicks "Accept Plan"
2. Confirmation dialog
3. POST `/api/score-cards/<score_card_id>/accept`
4. Backend updates status to `'Accepted'`
5. Adds entry to `approval_history`
6. Score card locked for planning

**Reject Flow:**
1. Employee clicks "Reject Plan"
2. Opens reject modal (requires reason)
3. POST `/api/score-cards/<score_card_id>/reject` with `{reason: string}`
4. Backend updates status to `'Rejected'`
5. Adds entry to `approval_history` with reason
6. Score card goes back to planning phase (status reset)

---

## Evaluation Phase Flow

After score card is accepted, evaluation phase begins:

1. **Employee Self-Evaluation:**
   - Employee rates goals, competencies, values
   - Status: `'Self Evaluation'`
   - Employee submits → Status: `'Pending Manager Evaluation'`

2. **Manager Evaluation:**
   - Manager rates team member's goals, competencies, values
   - Status: `'Pending Manager Evaluation'`
   - Manager submits → Status: `'Pending HR Review'`

3. **HR Review:**
   - HR rates goals, competencies, values (optional override)
   - Status: `'Pending HR Review'`
   - HR submits → Status: `'Completed'`

**Note:** Evaluation system is separate from score card planning. See `EVALUATION_SYSTEM_DOCUMENTATION.md` for details.

---

## Role-Based Capabilities

### HR Admin
**Score Card Management:**
- ✅ Create score cards for employees
- ✅ Edit category weightages (Goals %, Competencies %, Values %)
- ✅ Add/edit/delete goals, competencies, values
- ✅ Approve/reject Manager/Employee goals
- ✅ Send score card for employee acceptance
- ✅ View all score cards
- ✅ View planning discussion (always visible)

**Permissions Required:**
- `update_score_card_weightage`
- `send_score_card_acceptance`
- `view_all_score_cards`
- `create_goal`, `edit_goal`, `delete_goal`

### Manager
**Score Card Management:**
- ✅ View team member score cards
- ✅ View category weightages (READ-ONLY)
- ✅ Edit individual goal weights (must sum to HR-set `goalsWeightage`)
- ✅ Add/edit/delete goals (from library or custom)
- ✅ Add/edit/delete competencies
- ✅ Add/edit/delete values
- ✅ Accept/reject Employee goals
- ✅ Save and notify employee (TODO: implement API)
- ✅ View planning discussion (always visible)

**Permissions Required:**
- `view_team_score_cards`
- `create_goal`, `edit_goal`, `delete_goal`
- `send_score_card_acceptance` (for save and notify)

**Restrictions:**
- ❌ Cannot edit category weightages
- ❌ Cannot edit another manager's score cards
- ❌ Cannot edit goals after employee notified

### Employee
**Score Card Management:**
- ✅ View own score cards
- ✅ View category weightages (READ-ONLY)
- ✅ Edit individual goal weights (must sum to HR-set `goalsWeightage`)
- ✅ Add/edit/delete goals (from library or custom)
- ✅ Add/edit/delete competencies
- ✅ Add/edit/delete values
- ✅ Accept/reject score card plan
- ✅ View planning discussion (during planning phase)

**Permissions Required:**
- `view_employee_scorecards`
- `create_goal`, `edit_goal`, `delete_goal`

**Restrictions:**
- ❌ Cannot edit category weightages
- ❌ Cannot edit goals after acceptance phase

---

## Buttons & UI Elements by Role

### HR Score Card Details (`/score-card-details?id=X`)

**Planning Phase Buttons:**
- ✅ "Add Goal" (visible if `isPlanningPhase()`)
- ✅ "Add Competency" (visible if `isPlanningPhase()`)
- ✅ "Add Value" (visible if `isPlanningPhase()`)
- ✅ "Send for Employee Acceptance" (visible if `isPlanningPhase()`, enabled if `canSendForAcceptance()`)
- ✅ Weightage sliders (Goals %, Competencies %, Values %) - editable
- ✅ "Save Weightage" button
- ✅ "Accept" / "Reject" buttons for Manager/Employee goals

**Always Visible:**
- ✅ Planning Discussion section (no condition)
- ✅ Goals, Competencies, Values tabs

### Manager Score Card Details (`/manager-score-card-details?id=X`)

**Planning Phase Buttons:**
- ✅ "Add Goal" (visible if `isPlanningPhase()`)
- ✅ "Add Competency" (visible if `isPlanningPhase()`)
- ✅ "Add Value" (visible if `isPlanningPhase()`)
- ✅ "Save and Notify" (visible if `isPlanningPhase()`, enabled if `canSaveAndNotify()`)
- ✅ "Edit" / "Delete" buttons for Manager's own goals
- ✅ "Accept" / "Reject" buttons for Employee goals

**Always Visible:**
- ✅ Planning Discussion section (no condition)
- ✅ Category weightages (READ-ONLY display)
- ✅ Goals, Competencies, Values tabs

**Issue Found:** Buttons may not show if `isPlanningPhase()` returns false when loading by ID. Debug logging added.

### Employee Score Card Details (`/employee-score-card-details?periodId=X`)

**Planning Phase Buttons:**
- ✅ "Add Goal" (visible if `isPlanningPhase()`)
- ✅ "Add Competency" (visible if `isPlanningPhase()`)
- ✅ "Add Value" (visible if `isPlanningPhase()`)
- ✅ "Save and Notify" (visible if `isPlanningPhase()`, enabled if `canSaveAndNotify()`)
- ✅ "Edit" / "Delete" buttons for Employee's own goals

**Pending Acceptance Buttons:**
- ✅ "Accept Plan" (visible if `isPendingAcceptance()`)
- ✅ "Reject Plan" (visible if `isPendingAcceptance()`)

**Conditional Visibility:**
- ✅ Planning Discussion (visible if `isPlanningPhase()`)
- ✅ Category weightages (READ-ONLY display)

### Manager My Profile (`/manager-my-profile`)

**Score Card Tab:**
- ✅ Weightage display (READ-ONLY, progress bars)
- ✅ "Add Goal" button
- ✅ "View Details" button for score cards

**Fixed:** Removed editable sliders, replaced with read-only display (like employee profile).

---

## API Endpoints

### Score Card Endpoints

**GET `/api/score-cards/<score_card_id>`**
- Get score card details
- Returns: score card with employee, review period, weightages

**PUT `/api/score-cards/<score_card_id>/weightage`**
- Update category weightages (HR only)
- Body: `{goals_weightage, competencies_weightage, values_weightage}`
- Validation: Must sum to 100%

**POST `/api/score-cards/<score_card_id>/send-for-acceptance`**
- Send score card for employee acceptance (HR only)
- Validation: `total_goal_weight === goals_weightage`
- Updates status to `'pending_acceptance'`
- Creates notification for employee

**POST `/api/score-cards/<score_card_id>/accept`**
- Employee accepts score card
- Updates status to `'Accepted'`
- Adds to `approval_history`

**POST `/api/score-cards/<score_card_id>/reject`**
- Employee rejects score card
- Body: `{reason: string}`
- Updates status to `'Rejected'`
- Adds to `approval_history` with reason

**GET `/api/score-cards/<score_card_id>/goals`**
- Get all goals for score card

**POST `/api/score-cards/<score_card_id>/goals`**
- Add goal to score card
- Body: `{goal_name, description, weight, added_by_role, ...}`

**PUT `/api/goals/<goal_id>`**
- Update goal
- Body: `{goal_name, description, weight, status, ...}`
- Used for: Edit goal, Accept/reject goal (status update)

**DELETE `/api/goals/<goal_id>`**
- Soft delete goal

**GET `/api/score-cards/<score_card_id>/comments`**
- Get planning discussion comments

**POST `/api/score-cards/<score_card_id>/comments`**
- Add planning comment
- Body: `{text: string}`

**GET `/api/score-cards/manager/my-team`**
- Get score cards for manager's team members
- Query params: `review_period_id` (optional)

**GET `/api/score-cards/employee/my-score-cards`**
- Get employee's own score cards
- Also accessible by Manager (for self-evaluation)

---

## Validation Logic

### HR "Send for Employee Acceptance" Validation

**Function:** `canSendForAcceptance()` in `score-card-details.ts`

**Checks:**
1. `totalGoalWeight === goalsWeightage` (e.g., 60%)
2. `totalWeightage === 100%` (Goals + Competencies + Values)

**Backend Validation:** `/api/score-cards/<id>/send-for-acceptance`
- Validates `total_goal_weight === score_card.goals_weightage`
- Returns 400 error if validation fails

### Manager "Save and Notify" Validation

**Function:** `canSaveAndNotify()` in `manager-score-card-details.ts`

**Checks:**
1. `totalGoalWeight === goalsWeightage` (HR-set value, e.g., 60%)
2. `isPlanningPhase() === true`

**Note:** Does NOT check `totalWeightage === 100%` (only checks goals)

### Employee "Save and Notify" Validation

**Function:** `canSaveAndNotify()` in `employee-score-card-details.ts`

**Checks:**
1. `totalWeightage === 100%` (all categories)

**Note:** Different validation than Manager (checks all categories, not just goals)

---

## Issues & Inconsistencies Found

### 1. Status Value Inconsistencies
**Problem:** Multiple status values used for same phase:
- Planning: `'planning'`, `'Plan Started'`, `'Planning in Progress'`
- Pending Acceptance: `'pending_acceptance'`, `'Pending Employee Acceptance'`

**Impact:** `isPlanningPhase()` checks multiple values, but backend may use different values.

**Recommendation:** Standardize status values across backend and frontend.

### 2. Manager "Save and Notify" Not Implemented
**Problem:** `saveAndNotify()` in `manager-score-card-details.ts` only shows alert, no API call.

**Location:** `frontend/src/app/manager-score-card-details/manager-score-card-details.ts:435-443`

**Recommendation:** Implement API endpoint or reuse existing endpoint.

### 3. Employee "Save and Notify" Not Implemented
**Problem:** `saveAndNotify()` in `employee-score-card-details.ts` only shows alert, no API call.

**Location:** `frontend/src/app/employee-score-card-details/employee-score-card-details.ts:392-400`

**Recommendation:** Implement API endpoint or clarify if this is needed.

### 4. Planning Discussion Visibility Inconsistency
**Problem:** 
- HR: Always visible (no condition) ✅
- Manager: Always visible (no condition) ✅
- Employee: Only visible during planning phase (`*ngIf="isPlanningPhase()"`) ❌

**Recommendation:** Make Employee planning discussion always visible for consistency.

### 5. Manager Score Card Details Buttons Not Showing
**Problem:** When accessing `/manager-score-card-details?id=2`, buttons may not show if `isPlanningPhase()` returns false.

**Possible Causes:**
- Status value mismatch
- Score card not properly loaded
- Status not in expected planning phase values

**Fix Applied:** Added debug logging to `isPlanningPhase()` to diagnose.

### 6. Weightage Validation Inconsistencies
**Problem:** Different validation logic for HR, Manager, Employee:
- HR: Checks `totalGoalWeight === goalsWeightage` AND `totalWeightage === 100%`
- Manager: Only checks `totalGoalWeight === goalsWeightage`
- Employee: Only checks `totalWeightage === 100%`

**Recommendation:** Standardize validation logic across all roles.

### 7. Goal Status Values
**Problem:** Goal `status` field can be `'active'`, `'accepted'`, `'rejected'`, but these are not consistently used.

**Recommendation:** Document when goal status should be updated (HR approval/rejection).

### 8. Manager My Profile Weightage Sliders
**Fixed:** Replaced editable sliders with read-only display (like employee profile).

---

## Summary of Implementation Status

### ✅ Fully Implemented:
1. HR score card planning (add goals, competencies, values)
2. HR weightage editing (category weightages)
3. HR "Send for Employee Acceptance" (with validation)
4. Employee accept/reject score card
5. Planning discussion comments (auto-generated)
6. Goal approval/rejection by HR
7. Goal edit functionality for Manager
8. Read-only weightage display for Manager/Employee

### ⚠️ Partially Implemented:
1. Manager "Save and Notify" (UI exists, API call missing)
2. Employee "Save and Notify" (UI exists, API call missing)
3. Status value standardization (multiple values for same phase)

### ❌ Not Implemented:
1. Manager "Save and Notify" API endpoint
2. Employee "Save and Notify" API endpoint
3. Standardized status values

---

## Recommendations

1. **Standardize Status Values:** Create enum or constants for status values
2. **Implement Missing APIs:** Complete Manager/Employee "Save and Notify" functionality
3. **Consistent Validation:** Use same validation logic across all roles
4. **Planning Discussion:** Make always visible for all roles
5. **Documentation:** Update API documentation with all endpoints
6. **Testing:** Add unit tests for validation logic
7. **Error Handling:** Improve error messages for validation failures

---

**Last Updated:** Based on code analysis as of current implementation
**Files Analyzed:** 
- `models/score_card.py`
- `models/goal.py`
- `services/score_card_service.py`
- `app.py` (API routes)
- `frontend/src/app/score-card-details/`
- `frontend/src/app/manager-score-card-details/`
- `frontend/src/app/employee-score-card-details/`
- `frontend/src/app/manager-my-profile/`

