# Evaluation System - Complete Documentation

## Overview
The Evaluation System is a comprehensive performance management module that enables a three-stage evaluation workflow: Employee Self-Evaluation → Manager Evaluation → HR Review. The system tracks ratings and comments for Goals, Competencies, and Values across all three stages.

---

## Database Schema

### 1. **evaluations** Table
The main evaluation record that tracks the overall evaluation status and scores.

**Fields:**
- `id` (Primary Key): Unique evaluation identifier
- `score_card_id` (Foreign Key → score_cards.id): Links evaluation to a specific score card
- `status` (String, 50): Current evaluation status
  - Values: `'Self Evaluation'`, `'Pending Manager Evaluation'`, `'Pending HR Review'`, `'Completed'`
- `employee_overall_score` (Float, nullable): Weighted average of employee's goal ratings
- `manager_overall_score` (Float, nullable): Weighted average of manager's goal ratings
- `hr_overall_score` (Float, nullable): Weighted average of HR's goal ratings
- `final_score` (Float, nullable): Final calculated score (prefers HR score if available, otherwise average)
- `created_at` (DateTime): Record creation timestamp
- `updated_at` (DateTime): Last update timestamp
- `self_eval_submitted_at` (DateTime, nullable): When employee submitted self-evaluation
- `manager_eval_submitted_at` (DateTime, nullable): When manager submitted evaluation
- `hr_review_completed_at` (DateTime, nullable): When HR completed review

**Relationships:**
- One-to-One with `ScoreCard` (via `score_card_id`)
- One-to-Many with `GoalRating`, `CompetencyRating`, `ValueRating`

**Unique Constraints:**
- One evaluation per score card (enforced by application logic)

---

### 2. **goal_ratings** Table
Stores ratings and comments for each goal in an evaluation, with separate fields for Employee, Manager, and HR.

**Fields:**
- `id` (Primary Key): Unique rating identifier
- `evaluation_id` (Foreign Key → evaluations.id): Links to parent evaluation
- `goal_id` (Foreign Key → goals.id): Links to the specific goal being rated
- `employee_rating` (Float, nullable): Employee's rating (typically 1-5 scale)
- `employee_comments` (Text, nullable): Employee's comments/justification
- `manager_rating` (Float, nullable): Manager's rating
- `manager_comments` (Text, nullable): Manager's comments/feedback
- `hr_rating` (Float, nullable): HR's rating (optional override)
- `hr_comments` (Text, nullable): HR's comments

**Relationships:**
- Many-to-One with `Evaluation` (via `evaluation_id`)
- Many-to-One with `Goal` (via `goal_id`)

**Business Logic:**
- Each goal in a score card gets one rating record per evaluation
- Ratings are role-specific (Employee can only set employee_rating, etc.)
- Weight from the Goal table is used for weighted average calculations

---

### 3. **competency_ratings** Table
Stores ratings and comments for each competency in an evaluation.

**Fields:**
- `id` (Primary Key): Unique rating identifier
- `evaluation_id` (Foreign Key → evaluations.id): Links to parent evaluation
- `competency_id` (Foreign Key → score_card_competencies.id): Links to the specific competency
- `employee_rating` (Float, nullable): Employee's self-assessment rating
- `employee_comments` (Text, nullable): Employee's comments
- `manager_rating` (Float, nullable): Manager's assessment
- `manager_comments` (Text, nullable): Manager's feedback
- `hr_rating` (Float, nullable): HR's assessment
- `hr_comments` (Text, nullable): HR's comments

**Relationships:**
- Many-to-One with `Evaluation` (via `evaluation_id`)
- Many-to-One with `ScoreCardCompetency` (via `competency_id`)

---

### 4. **value_ratings** Table
Stores ratings and comments for each organizational value in an evaluation.

**Fields:**
- `id` (Primary Key): Unique rating identifier
- `evaluation_id` (Foreign Key → evaluations.id): Links to parent evaluation
- `value_id` (Foreign Key → score_card_values.id): Links to the specific value
- `employee_rating` (Float, nullable): Employee's self-assessment
- `employee_comments` (Text, nullable): Employee's comments
- `manager_rating` (Float, nullable): Manager's assessment
- `manager_comments` (Text, nullable): Manager's feedback
- `hr_rating` (Float, nullable): HR's assessment
- `hr_comments` (Text, nullable): HR's comments

**Relationships:**
- Many-to-One with `Evaluation` (via `evaluation_id`)
- Many-to-One with `ScoreCardValue` (via `value_id`)

---

### 5. **score_cards** Table (Related)
The score card is the foundation for evaluations. Each evaluation is linked to exactly one score card.

**Key Fields:**
- `id`: Score card identifier
- `employee_id`: Employee being evaluated
- `review_period_id`: Review period for this evaluation
- `goals_weightage`: Percentage weight for goals (default 60%)
- `competencies_weightage`: Percentage weight for competencies (default 25%)
- `values_weightage`: Percentage weight for values (default 15%)
- `status`: Score card status (planning, active, etc.)

**Unique Constraint:**
- One score card per employee per review period

---

## Backend Implementation

### Service Layer (`services/evaluation_service.py`)

#### 1. **initialize_evaluation(score_card_id)**
Creates an evaluation record and initializes rating records for all goals, competencies, and values.

**Process:**
1. Validates score card exists
2. Creates `Evaluation` record with status `'Self Evaluation'`
3. Creates `GoalRating` records for all goals in the score card
4. Creates `CompetencyRating` records for all competencies
5. Creates `ValueRating` records for all values
6. Commits all records to database

**Returns:** `(evaluation, None)` on success, `(None, error_message)` on failure

---

#### 2. **get_evaluation(evaluation_id)**
Retrieves complete evaluation details including all ratings, employee info, and review period.

**Returns:**
```python
{
    'evaluation': {
        'id': int,
        'score_card_id': int,
        'status': str,
        'employee_overall_score': float,
        'manager_overall_score': float,
        'hr_overall_score': float,
        'final_score': float,
        'created_at': str (ISO format),
        'updated_at': str,
        'self_eval_submitted_at': str,
        'manager_eval_submitted_at': str,
        'hr_review_completed_at': str
    },
    'goals': [GoalRating dicts],
    'competencies': [CompetencyRating dicts],
    'values': [ValueRating dicts],
    'employee': {
        'id': int,
        'employee_id': str,
        'full_name': str,
        'email': str
    },
    'review_period': {
        'id': int,
        'period_name': str,
        'period_type': str,
        'start_date': str,
        'end_date': str,
        'status': str
    }
}
```

---

#### 3. **update_goal_rating(evaluation_id, goal_id, data, role)**
Updates rating and comments for a specific goal based on user role.

**Parameters:**
- `evaluation_id`: Evaluation ID
- `goal_id`: Goal ID
- `data`: Dict with `rating` and/or `comments` keys
- `role`: User role (`'Employee'`, `'Manager'`, `'HR'`, or `'HR Admin'`)

**Logic:**
- Employee role → updates `employee_rating` and `employee_comments`
- Manager role → updates `manager_rating` and `manager_comments`
- HR/HR Admin role → updates `hr_rating` and `hr_comments`

**Returns:** `(rating, None)` on success, `(None, error_message)` on failure

**Similar functions:**
- `update_competency_rating(evaluation_id, competency_id, data, role)`
- `update_value_rating(evaluation_id, value_id, data, role)`

---

#### 4. **calculate_scores(evaluation)**
Calculates weighted average scores for an evaluation.

**Process:**
1. **Employee Overall Score:**
   - Sum of (employee_rating × goal.weight) for all rated goals
   - Divided by sum of weights for rated goals

2. **Manager Overall Score:**
   - Same calculation using manager_rating

3. **HR Overall Score:**
   - Same calculation using hr_rating

4. **Final Score:**
   - If HR score exists → use HR score
   - Otherwise → average of all available scores (employee, manager, HR)

**Note:** Only goal ratings are used for overall scores. Competencies and values are tracked separately.

---

#### 5. **submit_evaluation(evaluation_id, role)**
Handles status transitions in the evaluation workflow.

**Workflow States:**
1. **Initial State:** `'Self Evaluation'`
   - Employee can rate goals, competencies, values
   - Employee can submit → moves to `'Pending Manager Evaluation'`

2. **Manager Stage:** `'Pending Manager Evaluation'`
   - Manager can rate goals, competencies, values
   - Manager can submit → moves to `'Pending HR Review'`

3. **HR Stage:** `'Pending HR Review'`
   - HR can rate goals, competencies, values
   - HR can submit → moves to `'Completed'`

4. **Final State:** `'Completed'`
   - No further edits allowed

**Process:**
1. Validates current status matches role's expected status
2. Calls `calculate_scores()` to update overall scores
3. Updates status to next stage
4. Sets appropriate submission timestamp
5. Commits changes

**Returns:** `(evaluation, None)` on success, `(None, error_message)` on failure

---

#### 6. **get_employee_evaluations(employee_id)**
Fetches all evaluations for a specific employee.

**Query:**
```python
Evaluation.query.join(ScoreCard).filter(ScoreCard.employee_id == employee_id).all()
```

**Returns:** List of evaluation dictionaries

---

#### 7. **get_manager_evaluations(manager_id)**
Fetches evaluations for all employees reporting to a manager.

**Query:**
```python
Evaluation.query.join(ScoreCard).join(Employee).filter(
    Employee.reporting_manager_id == manager_id,
    Employee.deleted_at.is_(None),
    ScoreCard.deleted_at.is_(None)
).all()
```

**Returns:** List of evaluation dictionaries for team members

---

#### 8. **get_all_evaluations(period_id=None)**
Fetches all evaluations, optionally filtered by review period. Includes employee information.

**Query:**
- If `period_id` provided: Filters by `ScoreCard.review_period_id == period_id`
- Uses `joinedload` to eagerly load employee data
- Returns evaluations with embedded employee information

**Returns:** List of evaluation dictionaries with employee data

---

## API Endpoints

### 1. **POST /api/score-cards/{score_card_id}/initialize-evaluation**
Initializes an evaluation for a score card.

**Authentication:** Required (JWT token)

**Request Body:** Empty `{}`

**Response:**
- `201 Created`: Returns evaluation dictionary
- `400 Bad Request`: Error message if score card not found or evaluation already exists

**Usage:** Called when an employee starts their self-evaluation

---

### 2. **GET /api/my-evaluations**
Gets all evaluations for the logged-in employee.

**Authentication:** Required (JWT token)

**Response:**
- `200 OK`: Array of evaluation dictionaries
- `400 Bad Request`: If user is not an employee

**Usage:** Employee dashboard to see their own evaluations

---

### 3. **GET /api/manager/evaluations**
Gets all evaluations for employees reporting to the logged-in manager.

**Authentication:** Required (JWT token)
**Authorization:** Manager role + `view_evaluations` permission

**Response:**
- `200 OK`: Array of evaluation dictionaries for team members
- `400 Bad Request`: If user is not an employee
- `500 Internal Server Error`: If query fails

**Usage:** Manager evaluation page to see team member evaluations

---

### 4. **GET /api/evaluations?period_id={period_id}**
Gets all evaluations, optionally filtered by review period.

**Authentication:** Required (JWT token)
**Authorization:** HR Admin role + `view_evaluations` permission

**Query Parameters:**
- `period_id` (optional): Filter by review period ID

**Response:**
- `200 OK`: Array of evaluation dictionaries with employee information

**Usage:** HR evaluation page to see all evaluations for a review period

---

### 5. **GET /api/evaluations/{evaluation_id}**
Gets detailed evaluation information including all ratings.

**Authentication:** Required (JWT token)

**Response:**
- `200 OK`: Complete evaluation object with goals, competencies, values, employee, and review period
- `404 Not Found`: If evaluation doesn't exist

**Usage:** Evaluation details page for any role

---

### 6. **POST /api/evaluations/{evaluation_id}/goals/{goal_id}/rate**
Updates rating and comments for a specific goal.

**Authentication:** Required (JWT token)

**Request Body:**
```json
{
  "rating": 4.5,  // Optional, Float
  "comments": "Excellent performance"  // Optional, String
}
```

**Response:**
- `200 OK`: Updated rating dictionary
- `400 Bad Request`: Error message if rating not found

**Role-Based Behavior:**
- Employee → updates `employee_rating` and `employee_comments`
- Manager → updates `manager_rating` and `manager_comments`
- HR/HR Admin → updates `hr_rating` and `hr_comments`

**Similar Endpoints:**
- `POST /api/evaluations/{evaluation_id}/competencies/{comp_id}/rate`
- `POST /api/evaluations/{evaluation_id}/values/{val_id}/rate`

---

### 7. **POST /api/evaluations/{evaluation_id}/submit**
Submits an evaluation, advancing it to the next stage.

**Authentication:** Required (JWT token)

**Request Body:** Empty `{}`

**Response:**
- `200 OK`: Updated evaluation dictionary
- `400 Bad Request`: Error message if status transition is invalid

**Workflow:**
- Employee submits → `'Self Evaluation'` → `'Pending Manager Evaluation'`
- Manager submits → `'Pending Manager Evaluation'` → `'Pending HR Review'`
- HR submits → `'Pending HR Review'` → `'Completed'`

**Side Effects:**
- Calculates overall scores automatically
- Sets submission timestamp
- Updates evaluation status

---

## Frontend Implementation

### Service Layer (`frontend/src/services/evaluation.service.ts`)

The frontend service provides methods that map directly to backend API endpoints:

1. **initializeEvaluation(scoreCardId)**: Initializes evaluation
2. **getEvaluation(evaluationId)**: Gets evaluation details
3. **rateGoal(evaluationId, goalId, data)**: Updates goal rating
4. **rateCompetency(evaluationId, compId, data)**: Updates competency rating
5. **rateValue(evaluationId, valId, data)**: Updates value rating
6. **submitEvaluation(evaluationId)**: Submits evaluation
7. **getMyEvaluations()**: Gets employee's evaluations
8. **getManagerEvaluations()**: Gets manager's team evaluations
9. **getAllEvaluations(periodId?)**: Gets all evaluations (HR)

All methods include JWT token in Authorization header.

---

### Frontend Components

#### 1. **Employee Self-Evaluation**
**Components:**
- `employee-self-evaluation`: Lists active and completed review periods
- `employee-self-evaluation-details`: Form to rate goals, competencies, values

**Flow:**
1. Employee sees list of review periods with score cards
2. Clicks "Continue Evaluation" → navigates to details page
3. Fills in ratings and comments for goals, competencies, values
4. Submits → evaluation status changes to `'Pending Manager Evaluation'`

---

#### 2. **Manager Evaluation**
**Components:**
- `manager-evaluation-periods`: Lists review periods
- `manager-evaluation`: Lists team member evaluations for a period
- `manager-evaluation-details`: Form to rate team member's evaluation
- `manager-self-evaluation`: Manager's own self-evaluation
- `manager-self-evaluation-details`: Manager's self-evaluation form

**Flow:**
1. Manager sees review periods
2. Clicks period → sees team member evaluations
3. Clicks team member → rates their evaluation
4. Submits → evaluation status changes to `'Pending HR Review'`
5. Manager can also do their own self-evaluation

---

#### 3. **HR Evaluation**
**Components:**
- `evaluation-periods`: Lists all review periods with statistics
- `evaluation`: Lists all evaluations for a period
- `evaluation-details`: Form to rate and review any evaluation

**Flow:**
1. HR sees all review periods
2. Clicks period → sees all employee evaluations
3. Clicks employee → reviews and rates evaluation
4. Submits → evaluation status changes to `'Completed'`

---

## Data Flow

### Complete Evaluation Lifecycle

1. **Score Card Creation (Planning Phase)**
   - HR creates score cards for employees in a review period
   - Score cards contain goals, competencies, and values
   - Score card status: `'planning'` → `'active'`

2. **Evaluation Initialization**
   - Employee or system calls `initialize_evaluation(score_card_id)`
   - Creates `Evaluation` record with status `'Self Evaluation'`
   - Creates rating records for all goals, competencies, values

3. **Employee Self-Evaluation**
   - Employee rates goals, competencies, values
   - Each rating updates `employee_rating` and `employee_comments`
   - Employee submits → status → `'Pending Manager Evaluation'`
   - `calculate_scores()` runs → sets `employee_overall_score`

4. **Manager Evaluation**
   - Manager sees team member evaluations
   - Manager rates goals, competencies, values
   - Each rating updates `manager_rating` and `manager_comments`
   - Manager submits → status → `'Pending HR Review'`
   - `calculate_scores()` runs → sets `manager_overall_score`

5. **HR Review**
   - HR sees all evaluations
   - HR rates goals, competencies, values (optional override)
   - Each rating updates `hr_rating` and `hr_comments`
   - HR submits → status → `'Completed'`
   - `calculate_scores()` runs → sets `hr_overall_score` and `final_score`

6. **Completion**
   - Evaluation status: `'Completed'`
   - Final score calculated (prefers HR score)
   - No further edits allowed

---

## Key Features

### 1. **Role-Based Access Control**
- Employees can only see and edit their own evaluations
- Managers can see and edit their team members' evaluations
- HR can see and edit all evaluations
- Permissions enforced via `@role_required` and `@permission_required` decorators

### 2. **Status-Based Workflow**
- Strict state machine: Self Evaluation → Pending Manager → Pending HR → Completed
- Cannot skip stages or go backwards
- Status validation on submission

### 3. **Weighted Scoring**
- Goals have individual weights (must sum to 100%)
- Overall scores calculated as weighted averages
- Final score prioritizes HR score if available

### 4. **Multi-Stage Ratings**
- Each goal/competency/value can have three sets of ratings:
  - Employee self-assessment
  - Manager assessment
  - HR review (optional)
- All ratings preserved in database

### 5. **Audit Trail**
- Submission timestamps for each stage
- Created/updated timestamps on all records
- Full history of ratings and comments

---

## Database Relationships

```
ReviewPeriod (1) ──< (Many) ScoreCard (1) ──< (1) Evaluation
                                                      │
                                                      ├──< (Many) GoalRating ──> (1) Goal
                                                      ├──< (Many) CompetencyRating ──> (1) ScoreCardCompetency
                                                      └──< (Many) ValueRating ──> (1) ScoreCardValue

Employee (1) ──< (Many) ScoreCard
```

---

## Security Considerations

1. **Authentication:** All endpoints require JWT token
2. **Authorization:** Role-based and permission-based checks
3. **Data Isolation:** Employees can only access their own data
4. **Status Validation:** Cannot submit evaluations out of order
5. **Role Validation:** Ratings are role-specific (Employee can't set manager_rating)

---

## Performance Optimizations

1. **Eager Loading:** Uses `joinedload` to reduce database queries
2. **Caching:** Permissions and roles cached in memory
3. **Indexed Foreign Keys:** Database indexes on foreign key columns
4. **Batch Operations:** Rating updates committed in batches

---

## Error Handling

1. **Validation Errors:** Returns 400 with error message
2. **Not Found Errors:** Returns 404
3. **Authorization Errors:** Returns 403
4. **Server Errors:** Returns 500 with error details (in development)

---

## Future Enhancements

1. **Notification System:** Notify managers when employees submit
2. **Email Reminders:** Remind users of pending evaluations
3. **Bulk Operations:** Submit multiple evaluations at once
4. **Export Functionality:** Export evaluations to PDF/Excel
5. **Analytics Dashboard:** Visualize evaluation trends
6. **Rating History:** Track changes to ratings over time

---

## Summary

The Evaluation System is a comprehensive three-stage performance review workflow that:
- Tracks employee, manager, and HR ratings separately
- Enforces strict workflow progression
- Calculates weighted scores automatically
- Provides role-based access control
- Maintains complete audit trail
- Supports goals, competencies, and values evaluation

The system is built on a solid database foundation with proper relationships, constraints, and indexing, ensuring data integrity and performance.

