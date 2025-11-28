from extensions import db
from datetime import datetime

class ScoreCardCompetency(db.Model):
    __tablename__ = 'score_card_competencies'

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    score_card_id = db.Column(db.Integer, db.ForeignKey('score_cards.id'), nullable=False)
    
    # Link to library (optional if custom)
    library_id = db.Column(db.Integer, db.ForeignKey('competencies_library.id'), nullable=True)
    
    name = db.Column(db.String(255), nullable=False)
    description = db.Column(db.Text, nullable=True)
    target_level = db.Column(db.String(50), nullable=True)
    
    added_by_role = db.Column(db.String(20), nullable=False, default='HR')
    
    created_at = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)
    
    # Relationships
    score_card = db.relationship('ScoreCard', backref='competencies')
    library_item = db.relationship('CompetenciesLibrary')

    def to_dict(self):
        result = {
            'id': self.id,
            'score_card_id': self.score_card_id,
            'library_id': self.library_id,
            'name': self.name,
            'description': self.description,
            'target_level': self.target_level,
            'added_by_role': self.added_by_role,
            'created_at': self.created_at.isoformat(),
            'updated_at': self.updated_at.isoformat()
        }
        # Include library item data if available
        if self.library_item:
            result['library_item'] = {
                'min_proficiency_level': self.library_item.min_proficiency_level,
                'max_proficiency_level': self.library_item.max_proficiency_level
            }
        return result
