#!/usr/bin/env python3
"""
Script to fix employee-user links for existing employees.

This script links users to employees based on matching email addresses.
It's useful for fixing existing data where employees were created but
users weren't properly linked.

SAFETY FEATURES:
- Dry-run mode to preview changes without making them
- Only links employees that don't already have a user linked
- Only links users that aren't already linked to another employee
- Checks for existing score cards/evaluations before linking
- Provides detailed warnings about potential impacts

Usage:
    # Preview changes (safe, no database changes)
    python scripts/fix_employee_user_links.py --dry-run
    
    # Actually make the changes
    python scripts/fix_employee_user_links.py
"""

import sys
import os
import argparse

# Add parent directory to path to import app modules
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from extensions import db
from models.user import User
from models.employee import Employee
from models.score_card import ScoreCard
from app import create_app


def check_employee_data(employee):
    """Check if employee has existing score cards or evaluations"""
    score_cards = ScoreCard.query.filter_by(
        employee_id=employee.id,
        deleted_at=None
    ).count()
    
    return {
        'has_score_cards': score_cards > 0,
        'score_card_count': score_cards
    }


def fix_employee_user_links(dry_run=True):
    """Link users to employees based on matching email addresses"""
    app = create_app()
    
    with app.app_context():
        # Get all employees without linked users
        employees = Employee.query.filter(
            Employee.deleted_at.is_(None),
            Employee.is_active == True
        ).all()
        
        linked_count = 0
        skipped_count = 0
        error_count = 0
        would_link = []
        warnings = []
        
        print("=" * 70)
        if dry_run:
            print("🔍 DRY-RUN MODE: No changes will be made to the database")
        else:
            print("⚠️  LIVE MODE: Changes will be committed to the database")
        print("=" * 70)
        print(f"\nFound {len(employees)} active employees to check...\n")
        print("-" * 70)
        
        for employee in employees:
            # Check if employee already has a linked user
            existing_user = User.query.filter_by(
                employee_id=employee.id,
                deleted_at=None
            ).first()
            
            if existing_user:
                print(f"✓ SKIP: Employee {employee.employee_id} ({employee.full_name})")
                print(f"  └─ Already linked to user: {existing_user.username} ({existing_user.email})")
                skipped_count += 1
                continue
            
            # Check employee's existing data
            emp_data = check_employee_data(employee)
            
            # Try to find user by matching email
            user = User.query.filter(
                User.email == employee.email,
                User.deleted_at.is_(None)
            ).first()
            
            if user:
                # Check if user is already linked to a different employee
                if user.employee_id and user.employee_id != employee.id:
                    other_employee = Employee.query.get(user.employee_id)
                    print(f"⚠ SKIP: User {user.username} ({user.email})")
                    print(f"  └─ Already linked to employee: {other_employee.employee_id if other_employee else 'unknown'}")
                    print(f"  └─ Cannot link to employee {employee.employee_id} ({employee.full_name})")
                    skipped_count += 1
                    continue
                
                # Check for multiple users with same email (potential issue)
                duplicate_users = User.query.filter(
                    User.email == employee.email,
                    User.deleted_at.is_(None)
                ).count()
                
                if duplicate_users > 1:
                    warnings.append({
                        'type': 'duplicate_email',
                        'employee': employee,
                        'user': user,
                        'message': f"Multiple users found with email {employee.email}"
                    })
                
                # Prepare link information
                link_info = {
                    'employee': employee,
                    'user': user,
                    'has_score_cards': emp_data['has_score_cards'],
                    'score_card_count': emp_data['score_card_count']
                }
                
                if dry_run:
                    would_link.append(link_info)
                    status = "WOULD LINK"
                    icon = "🔗"
                else:
                    # Actually link user to employee
                    try:
                        user.employee_id = employee.id
                        db.session.commit()
                        status = "LINKED"
                        icon = "✓"
                        linked_count += 1
                    except Exception as e:
                        status = "ERROR"
                        icon = "✗"
                        error_count += 1
                        print(f"{icon} {status}: Employee {employee.employee_id} ({employee.full_name})")
                        print(f"  └─ Error: {str(e)}")
                        db.session.rollback()
                        continue
                
                # Print link information
                print(f"{icon} {status}: Employee {employee.employee_id} ({employee.full_name})")
                print(f"  └─ User: {user.username} ({user.email})")
                print(f"  └─ Role: {user.role.role_name if user.role else 'Unknown'}")
                if emp_data['has_score_cards']:
                    print(f"  └─ ⚠️  Employee has {emp_data['score_card_count']} existing score card(s)")
                    print(f"  └─ ⚠️  Linking will enable user to view these score cards")
                
                if not dry_run:
                    linked_count += 1
            else:
                print(f"⚠ SKIP: Employee {employee.employee_id} ({employee.full_name})")
                print(f"  └─ No user found with email: {employee.email}")
                skipped_count += 1
        
        print("-" * 70)
        print("\n📊 SUMMARY:")
        print(f"  {'Would link' if dry_run else 'Linked'}: {len(would_link) if dry_run else linked_count}")
        print(f"  Skipped: {skipped_count}")
        print(f"  Errors: {error_count}")
        print(f"  Total checked: {len(employees)}")
        
        if warnings:
            print("\n⚠️  WARNINGS:")
            for warning in warnings:
                print(f"  - {warning['message']}")
        
        if dry_run and would_link:
            print("\n" + "=" * 70)
            print("💡 To apply these changes, run:")
            print("   python scripts/fix_employee_user_links.py")
            print("=" * 70)
        
        if not dry_run and linked_count > 0:
            print("\n✅ Changes committed successfully!")
            print("💡 Employees can now access their score cards when logged in.")


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description='Fix employee-user links')
    parser.add_argument('--dry-run', action='store_true', default=True,
                        help='Preview changes without making them (default: True)')
    parser.add_argument('--apply', action='store_true',
                        help='Actually apply the changes (overrides --dry-run)')
    
    args = parser.parse_args()
    
    # If --apply is used, disable dry-run
    dry_run = not args.apply if args.apply else args.dry_run
    
    fix_employee_user_links(dry_run=dry_run)

