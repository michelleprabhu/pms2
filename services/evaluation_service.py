from extensions import db
from models.evaluation import Evaluation, GoalRating, CompetencyRating, ValueRating
from models.score_card import ScoreCard
from models.goal import Goal
from models.score_card_competency import ScoreCardCompetency
from models.score_card_value import ScoreCardValue
from models.employee import Employee
from datetime import datetime

def get_employee_evaluations(employee_id):
    """Fetches evaluations for a specific employee"""
    evaluations = Evaluation.query.join(ScoreCard).filter(ScoreCard.employee_id == employee_id).all()
    return [e.to_dict() for e in evaluations]

def get_manager_evaluations(manager_id):
    """Fetches evaluations for employees reporting to a specific manager"""
    from models.score_card import ScoreCard
    from models.employee import Employee
    # Join through ScoreCard to Employee to find team members
    evaluations = Evaluation.query.join(
        ScoreCard, Evaluation.score_card_id == ScoreCard.id
    ).join(
        Employee, ScoreCard.employee_id == Employee.id
    ).filter(
        Employee.reporting_manager_id == manager_id,
        Employee.deleted_at.is_(None),
        ScoreCard.deleted_at.is_(None)
    ).all()
    return [e.to_dict() for e in evaluations]

def get_all_evaluations(period_id=None):
    """
    Fetches all evaluations, optionally filtered by review period.
    Only includes evaluations for score cards with status = 'accepted' (plan finalized).
    Includes employee information and role/type.
    """
    from models.employee import Employee
    from models.user import User
    from models.role import Role
    from sqlalchemy.orm import joinedload
    
    # Only include evaluations for score cards that are finalized (accepted)
    # Status can be 'finalized', 'accepted', 'Accepted', or 'active' (all indicate plan is finalized)
    from sqlalchemy import or_
    query = Evaluation.query.join(ScoreCard).filter(
        or_(
            ScoreCard.status == 'finalized',  # New: HR finalized score cards
            ScoreCard.status == 'accepted',
            ScoreCard.status == 'Accepted',
            ScoreCard.status == 'active'
        ),
        ScoreCard.deleted_at.is_(None)
    ).options(
        joinedload(Evaluation.score_card).joinedload(ScoreCard.employee)
    )
    
    if period_id:
        query = query.filter(ScoreCard.review_period_id == period_id)
    
    evaluations = query.all()
    
    result = []
    for e in evaluations:
        eval_dict = e.to_dict()
        # Add employee information including role
        if e.score_card and e.score_card.employee:
            emp = e.score_card.employee
            # Get employee's role from user relationship
            user_role = None
            if emp.user:
                if emp.user.role:
                    user_role = emp.user.role.role_name
            
            eval_dict['employee'] = {
                'id': emp.id,
                'employee_id': emp.employee_id,
                'full_name': emp.full_name,
                'email': emp.email,
                'role': user_role  # Add role/type
            }
        result.append(eval_dict)
    
    return result

def initialize_evaluation(score_card_id):
    """
    Creates an Evaluation record for a Score Card if it doesn't exist.
    Also initializes rating records for all goals, competencies, and values.
    """
    score_card = ScoreCard.query.get(score_card_id)
    if not score_card:
        return None, "Score card not found"

    # Check if evaluation already exists
    evaluation = Evaluation.query.filter_by(score_card_id=score_card_id).first()
    if not evaluation:
        evaluation = Evaluation(
            score_card_id=score_card_id,
            status='Self Evaluation'
        )
        db.session.add(evaluation)
        db.session.commit()

    # Initialize Goal Ratings
    goals = Goal.query.filter_by(score_card_id=score_card_id).all()
    for goal in goals:
        rating = GoalRating.query.filter_by(evaluation_id=evaluation.id, goal_id=goal.id).first()
        if not rating:
            rating = GoalRating(evaluation_id=evaluation.id, goal_id=goal.id)
            db.session.add(rating)

    # Initialize Competency Ratings
    competencies = ScoreCardCompetency.query.filter_by(score_card_id=score_card_id).all()
    for comp in competencies:
        rating = CompetencyRating.query.filter_by(evaluation_id=evaluation.id, competency_id=comp.id).first()
        if not rating:
            rating = CompetencyRating(evaluation_id=evaluation.id, competency_id=comp.id)
            db.session.add(rating)

    # Initialize Value Ratings
    values = ScoreCardValue.query.filter_by(score_card_id=score_card_id).all()
    for val in values:
        rating = ValueRating.query.filter_by(evaluation_id=evaluation.id, value_id=val.id).first()
        if not rating:
            rating = ValueRating(evaluation_id=evaluation.id, value_id=val.id)
            db.session.add(rating)

    db.session.commit()
    return evaluation, None

def get_evaluation(evaluation_id):
    """Fetches evaluation details including all ratings, employee info, and review period"""
    evaluation = Evaluation.query.get(evaluation_id)
    if not evaluation:
        return None
    
    result = {
        'evaluation': evaluation.to_dict(),
        'goals': [r.to_dict() for r in evaluation.goal_ratings],
        'competencies': [r.to_dict() for r in evaluation.competency_ratings],
        'values': [r.to_dict() for r in evaluation.value_ratings]
    }
    
    # Add score card weightages (critical for score calculations!)
    if evaluation.score_card:
        result['score_card'] = {
            'id': evaluation.score_card.id,
            'goals_weightage': evaluation.score_card.goals_weightage,
            'competencies_weightage': evaluation.score_card.competencies_weightage,
            'values_weightage': evaluation.score_card.values_weightage
        }
    
    # Add employee information
    if evaluation.score_card and evaluation.score_card.employee:
        emp = evaluation.score_card.employee
        result['employee'] = {
            'id': emp.id,
            'employee_id': emp.employee_id,
            'full_name': emp.full_name,
            'email': emp.email
        }
    
    # Add review period information
    if evaluation.score_card and evaluation.score_card.review_period:
        rp = evaluation.score_card.review_period
        result['review_period'] = {
            'id': rp.id,
            'period_name': rp.period_name,
            'period_type': rp.period_type,
            'start_date': rp.start_date.isoformat() if rp.start_date else None,
            'end_date': rp.end_date.isoformat() if rp.end_date else None,
            'status': rp.status
        }
    
    return result

def update_goal_rating(evaluation_id, goal_id, data, role):
    """Updates rating for a specific goal based on user role"""
    rating = GoalRating.query.filter_by(evaluation_id=evaluation_id, goal_id=goal_id).first()
    if not rating:
        return None, "Rating record not found"

    if role == 'Employee':
        if 'rating' in data: rating.employee_rating = data['rating']
        if 'comments' in data: rating.employee_comments = data['comments']
    elif role == 'Manager':
        if 'rating' in data: rating.manager_rating = data['rating']
        if 'comments' in data: rating.manager_comments = data['comments']
    elif role in ['HR', 'HR Admin']:
        if 'rating' in data: rating.hr_rating = data['rating']
        if 'comments' in data: rating.hr_comments = data['comments']
    
    db.session.commit()
    return rating, None

def update_competency_rating(evaluation_id, competency_id, data, role):
    """Updates rating for a specific competency based on user role"""
    rating = CompetencyRating.query.filter_by(evaluation_id=evaluation_id, competency_id=competency_id).first()
    if not rating:
        return None, "Rating record not found"

    if role == 'Employee':
        if 'rating' in data: rating.employee_rating = data['rating']
        if 'comments' in data: rating.employee_comments = data['comments']
    elif role == 'Manager':
        if 'rating' in data: rating.manager_rating = data['rating']
        if 'comments' in data: rating.manager_comments = data['comments']
    elif role in ['HR', 'HR Admin']:
        if 'rating' in data: rating.hr_rating = data['rating']
        if 'comments' in data: rating.hr_comments = data['comments']
    
    db.session.commit()
    return rating, None

def update_value_rating(evaluation_id, value_id, data, role):
    """Updates rating for a specific value based on user role"""
    rating = ValueRating.query.filter_by(evaluation_id=evaluation_id, value_id=value_id).first()
    if not rating:
        return None, "Rating record not found"

    if role == 'Employee':
        if 'rating' in data: rating.employee_rating = data['rating']
        if 'comments' in data: rating.employee_comments = data['comments']
    elif role == 'Manager':
        if 'rating' in data: rating.manager_rating = data['rating']
        if 'comments' in data: rating.manager_comments = data['comments']
    elif role in ['HR', 'HR Admin']:
        if 'rating' in data: rating.hr_rating = data['rating']
        if 'comments' in data: rating.hr_comments = data['comments']
    
    db.session.commit()
    return rating, None

def calculate_scores(evaluation):
    """Calculate weighted average scores for an evaluation"""
    # Calculate employee overall score from goal ratings
    goal_ratings = evaluation.goal_ratings
    if goal_ratings:
        total_weight = sum(gr.goal.weight for gr in goal_ratings if gr.goal and gr.employee_rating is not None)
        if total_weight > 0:
            weighted_sum = sum(gr.employee_rating * gr.goal.weight for gr in goal_ratings if gr.goal and gr.employee_rating is not None)
            evaluation.employee_overall_score = round(weighted_sum / total_weight, 2)
    
    # Calculate manager overall score
    if goal_ratings:
        total_weight = sum(gr.goal.weight for gr in goal_ratings if gr.goal and gr.manager_rating is not None)
        if total_weight > 0:
            weighted_sum = sum(gr.manager_rating * gr.goal.weight for gr in goal_ratings if gr.goal and gr.manager_rating is not None)
            evaluation.manager_overall_score = round(weighted_sum / total_weight, 2)
    
    # Calculate HR overall score
    if goal_ratings:
        total_weight = sum(gr.goal.weight for gr in goal_ratings if gr.goal and gr.hr_rating is not None)
        if total_weight > 0:
            weighted_sum = sum(gr.hr_rating * gr.goal.weight for gr in goal_ratings if gr.goal and gr.hr_rating is not None)
            evaluation.hr_overall_score = round(weighted_sum / total_weight, 2)
    
    # Calculate final score (average of all available scores or use HR score if available)
    scores = []
    if evaluation.employee_overall_score:
        scores.append(evaluation.employee_overall_score)
    if evaluation.manager_overall_score:
        scores.append(evaluation.manager_overall_score)
    if evaluation.hr_overall_score:
        scores.append(evaluation.hr_overall_score)
    
    if scores:
        # Prefer HR score if available, otherwise average
        if evaluation.hr_overall_score:
            evaluation.final_score = evaluation.hr_overall_score
        else:
            evaluation.final_score = round(sum(scores) / len(scores), 2)

def submit_evaluation(evaluation_id, role):
    """Handles status transitions for evaluation workflow"""
    evaluation = Evaluation.query.get(evaluation_id)
    if not evaluation:
        return None, "Evaluation not found"

    if role == 'Employee':
        if evaluation.status != 'Self Evaluation':
            return None, "Invalid status for employee submission"
        calculate_scores(evaluation)
        evaluation.status = 'Pending Manager Evaluation'
        evaluation.self_eval_submitted_at = datetime.utcnow()
        
    elif role == 'Manager':
        if evaluation.status != 'Pending Manager Evaluation':
            return None, "Invalid status for manager submission"
        calculate_scores(evaluation)
        evaluation.status = 'Pending HR Review'
        evaluation.manager_eval_submitted_at = datetime.utcnow()
        
    elif role in ['HR', 'HR Admin']:
        if evaluation.status != 'Pending HR Review':
            return None, "Invalid status for HR completion"
        calculate_scores(evaluation)
        evaluation.status = 'Completed'
        evaluation.hr_review_completed_at = datetime.utcnow()
        
    db.session.commit()
    return evaluation, None

