from extensions import db
from models.score_card import ScoreCard
from models.employee import Employee
from datetime import datetime


def create_score_card(user_id=None, title=None, period_start=None, period_end=None, status='planning', 
                      employee_id=None, review_period_id=None, created_by_user_id=None):
    """
    Create a single score card (legacy support + new score card support).
    
    Args:
        Legacy parameters: user_id, title, period_start, period_end, status
        New parameters: employee_id, review_period_id, created_by_user_id
    """
    score_card = ScoreCard(
        employee_id=employee_id,
        review_period_id=review_period_id,
        status=status,
        title=title,
        user_id=user_id,
        created_by=created_by_user_id
    )
    db.session.add(score_card)
    db.session.commit()
    return score_card


def bulk_create_score_cards(review_period_id, employee_ids, created_by_user_id):
    """
    Bulk create score cards for multiple employees.
    
    Args:
        review_period_id: ID of the review period
        employee_ids: List of employee IDs
        created_by_user_id: ID of the user creating these score cards
        
    Returns:
        List of created ScoreCard objects
    """
    created_score_cards = []
    
    for employee_id in employee_ids:
        # Check if a score card already exists for this employee and review period
        existing = ScoreCard.query.filter_by(
            employee_id=employee_id,
            review_period_id=review_period_id,
            deleted_at=None
        ).first()
        
        if existing:
            # Skip if already exists
            continue
        
        # Create new score card with status="planning"
        score_card = ScoreCard(
            employee_id=employee_id,
            review_period_id=review_period_id,
            status='planning',
            created_by=created_by_user_id,
            created_at=datetime.utcnow(),
            updated_at=datetime.utcnow()
        )
        db.session.add(score_card)
        created_score_cards.append(score_card)
    
    # Commit all at once
    if created_score_cards:
        db.session.commit()
        # Reload to get all relationships
        for score_card in created_score_cards:
            db.session.refresh(score_card)
    
    return created_score_cards


def get_user_score_cards(user_id):
    """
    Get all score cards for a user.
    
    Args:
        user_id: ID of the user
        
    Returns:
        List of ScoreCard objects
    """
    return ScoreCard.query.filter_by(
        user_id=user_id,
        deleted_at=None
    ).all()


def accept_score_card(score_card_id, user_id):
    """
    Employee accepts the score card goals - sends to HR for finalization.
    """
    score_card = ScoreCard.query.get(score_card_id)
    if not score_card:
        return None
    
    # Update status to pending HR finalization (not final yet)
    score_card.status = 'pending_hr_finalization'
    
    # Add to history
    history = list(score_card.approval_history) if score_card.approval_history else []
    history.append({
        'status': 'pending_hr_finalization',
        'action': 'employee_accepted',
        'user_id': user_id,
        'timestamp': datetime.utcnow().isoformat()
    })
    score_card.approval_history = history
    score_card.updated_at = datetime.utcnow()
    
    db.session.commit()
    
    # Notify HR admins
    try:
        from services.notification_service import create_notification
        from models.user import User
        from models.role import Role
        
        hr_admin_role = Role.query.filter_by(name='HR Admin').first()
        if hr_admin_role:
            hr_admin_users = User.query.filter_by(role_id=hr_admin_role.id, deleted_at=None).all()
            for hr_user in hr_admin_users:
                create_notification(
                    recipient_id=hr_user.id,
                    message=f'Employee has accepted score card for {score_card.review_period.name if score_card.review_period else "Review Period"}. Please finalize.',
                    entity_type='score_card',
                    entity_id=score_card_id
                )
    except Exception as e:
        print(f'Error creating notification: {e}')
    
    return score_card


def reject_score_card(score_card_id, user_id, reason):
    """
    Employee rejects the score card goals.
    """
    score_card = ScoreCard.query.get(score_card_id)
    if not score_card:
        return None
    
    # Update status - usually goes back to planning or stays rejected until fixed
    score_card.status = 'Rejected'
    
    # Add to history
    history = list(score_card.approval_history) if score_card.approval_history else []
    history.append({
        'status': 'Rejected',
        'user_id': user_id,
        'reason': reason,
        'timestamp': datetime.utcnow().isoformat()
    })
    score_card.approval_history = history
    score_card.updated_at = datetime.utcnow()
    
    db.session.commit()
    return score_card
