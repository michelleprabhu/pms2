from extensions import db
from datetime import datetime

class Evaluation(db.Model):
    __tablename__ = 'evaluations'

    id = db.Column(db.Integer, primary_key=True)
    score_card_id = db.Column(db.Integer, db.ForeignKey('score_cards.id'), nullable=False)
    
    # Status tracking
    # 'Self Evaluation', 'Pending Manager Evaluation', 'Pending HR Review', 'Completed'
    status = db.Column(db.String(50), default='Self Evaluation')
    
    # Overall Scores (Calculated)
    employee_overall_score = db.Column(db.Float, nullable=True)
    manager_overall_score = db.Column(db.Float, nullable=True)
    hr_overall_score = db.Column(db.Float, nullable=True)
    final_score = db.Column(db.Float, nullable=True)
    
    # Timestamps
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Submission timestamps
    self_eval_submitted_at = db.Column(db.DateTime, nullable=True)
    manager_eval_submitted_at = db.Column(db.DateTime, nullable=True)
    hr_review_completed_at = db.Column(db.DateTime, nullable=True)

    # Relationships
    score_card = db.relationship('ScoreCard', backref=db.backref('evaluation', uselist=False))
    goal_ratings = db.relationship('GoalRating', backref='evaluation', lazy=True, cascade="all, delete-orphan")
    competency_ratings = db.relationship('CompetencyRating', backref='evaluation', lazy=True, cascade="all, delete-orphan")
    value_ratings = db.relationship('ValueRating', backref='evaluation', lazy=True, cascade="all, delete-orphan")

    def to_dict(self):
        return {
            'id': self.id,
            'score_card_id': self.score_card_id,
            'status': self.status,
            'employee_overall_score': self.employee_overall_score,
            'manager_overall_score': self.manager_overall_score,
            'hr_overall_score': self.hr_overall_score,
            'final_score': self.final_score,
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'updated_at': self.updated_at.isoformat() if self.updated_at else None,
            'self_eval_submitted_at': self.self_eval_submitted_at.isoformat() if self.self_eval_submitted_at else None,
            'manager_eval_submitted_at': self.manager_eval_submitted_at.isoformat() if self.manager_eval_submitted_at else None,
            'hr_review_completed_at': self.hr_review_completed_at.isoformat() if self.hr_review_completed_at else None
        }

class GoalRating(db.Model):
    __tablename__ = 'goal_ratings'

    id = db.Column(db.Integer, primary_key=True)
    evaluation_id = db.Column(db.Integer, db.ForeignKey('evaluations.id'), nullable=False)
    goal_id = db.Column(db.Integer, db.ForeignKey('goals.id'), nullable=False)
    
    # Employee Self-Evaluation
    employee_rating = db.Column(db.Float, nullable=True)
    employee_comments = db.Column(db.Text, nullable=True)
    
    # Manager Evaluation
    manager_rating = db.Column(db.Float, nullable=True)
    manager_comments = db.Column(db.Text, nullable=True)
    
    # HR Review (Optional override)
    hr_rating = db.Column(db.Float, nullable=True)
    hr_comments = db.Column(db.Text, nullable=True)

    # Relationship to Goal
    goal = db.relationship('Goal')

    def to_dict(self):
        return {
            'id': self.id,
            'evaluation_id': self.evaluation_id,
            'goal_id': self.goal_id,
            'goal_name': self.goal.goal_name if self.goal else None,
            'weight': self.goal.weight if self.goal else 0,
            'employee_rating': self.employee_rating,
            'employee_comments': self.employee_comments,
            'manager_rating': self.manager_rating,
            'manager_comments': self.manager_comments,
            'hr_rating': self.hr_rating,
            'hr_comments': self.hr_comments
        }

class CompetencyRating(db.Model):
    __tablename__ = 'competency_ratings'

    id = db.Column(db.Integer, primary_key=True)
    evaluation_id = db.Column(db.Integer, db.ForeignKey('evaluations.id'), nullable=False)
    competency_id = db.Column(db.Integer, db.ForeignKey('score_card_competencies.id'), nullable=False)
    
    employee_rating = db.Column(db.Float, nullable=True)
    employee_comments = db.Column(db.Text, nullable=True)
    
    manager_rating = db.Column(db.Float, nullable=True)
    manager_comments = db.Column(db.Text, nullable=True)
    
    hr_rating = db.Column(db.Float, nullable=True)
    hr_comments = db.Column(db.Text, nullable=True)

    competency = db.relationship('ScoreCardCompetency')

    def to_dict(self):
        return {
            'id': self.id,
            'evaluation_id': self.evaluation_id,
            'competency_id': self.competency_id,
            'competency_name': self.competency.name if self.competency else None,
            'description': self.competency.description if self.competency else None,
            'min_proficiency_level': '1',  # Default, can be enhanced if stored
            'max_proficiency_level': '5',  # Default, can be enhanced if stored
            'employee_rating': self.employee_rating,
            'employee_comments': self.employee_comments,
            'manager_rating': self.manager_rating,
            'manager_comments': self.manager_comments,
            'hr_rating': self.hr_rating,
            'hr_comments': self.hr_comments
        }

class ValueRating(db.Model):
    __tablename__ = 'value_ratings'

    id = db.Column(db.Integer, primary_key=True)
    evaluation_id = db.Column(db.Integer, db.ForeignKey('evaluations.id'), nullable=False)
    value_id = db.Column(db.Integer, db.ForeignKey('score_card_values.id'), nullable=False)
    
    employee_rating = db.Column(db.Float, nullable=True)
    employee_comments = db.Column(db.Text, nullable=True)
    
    manager_rating = db.Column(db.Float, nullable=True)
    manager_comments = db.Column(db.Text, nullable=True)
    
    hr_rating = db.Column(db.Float, nullable=True)
    hr_comments = db.Column(db.Text, nullable=True)

    value = db.relationship('ScoreCardValue')

    def to_dict(self):
        return {
            'id': self.id,
            'evaluation_id': self.evaluation_id,
            'value_id': self.value_id,
            'value_name': self.value.name if self.value else None,
            'employee_rating': self.employee_rating,
            'employee_comments': self.employee_comments,
            'manager_rating': self.manager_rating,
            'manager_comments': self.manager_comments,
            'hr_rating': self.hr_rating,
            'hr_comments': self.hr_comments
        }