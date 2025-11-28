import { Component, OnInit, inject } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { Router, ActivatedRoute } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { GoalsLibraryService } from '../../services/goals-library.service';

interface ScoreCard {
  employeeName: string;
  reviewPeriod: string;
  status: string;
}

interface Goal {
  id: number;
  name: string;
  description: string;
  successCriteria: string;
  status: string;
  weight: number;
  reviewPeriod: string;
  startDate: string;
  endDate: string;
  addedBy: 'HR' | 'Manager' | 'Employee';
}

interface PlanningComment {
  id: number;
  role: 'HR' | 'Manager' | 'Employee';
  text: string;
  timestamp: Date;
}

interface Competency {
  name: string;
  description: string;
  minLevel: number;
  maxLevel: number;
}

interface Value {
  name: string;
  description: string;
}

@Component({
  selector: 'app-score-card-details',
  imports: [CommonModule, FormsModule, DatePipe],
  templateUrl: './score-card-details.html',
  styleUrl: './score-card-details.css',
})
export class ScoreCardDetails implements OnInit {
  isSidebarCollapsed = false;
  activeTab: string = 'goals';
  scoreCard: ScoreCard | null = null;
  scoreCardId: number = 0;
  newComment: string = '';
  apiUrl = 'http://localhost:5003/api';
  employeeInfo: any = null;

  // Add Goal Modal
  showAddGoalModal: boolean = false;
  selectedLibraryGoal: string = '';
  libraryGoals: any[] = [];
  isLoadingLibraryGoals = false;
  private goalsLibraryService = inject(GoalsLibraryService);

  newGoal = {
    name: '',
    description: '',
    status: '',
    weight: 0,
    startDate: '',
    endDate: '',
    deadlineDate: ''
  };

  // Add Competency Modal
  showAddCompetencyModal: boolean = false;
  selectedLibraryCompetency: string = '';
  libraryCompetencies: any[] = [];
  isLoadingLibraryCompetencies = false;

  newCompetency = {
    name: '',
    description: '',
    targetLevel: ''
  };

  // Add Value Modal
  showAddValueModal: boolean = false;
  selectedLibraryValue: string = '';
  libraryValues: any[] = [];
  isLoadingLibraryValues = false;

  newValue = {
    name: '',
    description: ''
  };
  goalsWeightage: number = 60;
  competenciesWeightage: number = 25;
  valuesWeightage: number = 15;
  planningProgress: any = {
    HR: { count: 0, total_weight: 0 },
    Manager: { count: 0, total_weight: 0 },
    Employee: { count: 0, total_weight: 0 },
    total_weight: 0
  };

  goals: Goal[] = [];

  planningComments: PlanningComment[] = [];

  competencies: Competency[] = [];

  values: Value[] = [];

  constructor(private router: Router, private route: ActivatedRoute, private http: HttpClient) {
    // Initialize with null - will be loaded from API
    this.scoreCard = null;
  }

  ngOnInit() {
    this.route.queryParams.subscribe(params => {
      this.scoreCardId = +params['id'] || 0;
      if (this.scoreCardId) {
        this.loadScoreCardDetails();
        this.loadGoals();
        this.loadPlanningComments();
        this.loadCompetencies();
        this.loadValues();
      }
    });
  }

  loadScoreCardDetails() {
    const token = localStorage.getItem('token');
    if (!token) return;

    const headers = new HttpHeaders({
      'Authorization': `Bearer ${token}`
    });

    this.http.get(`${this.apiUrl}/score-cards/${this.scoreCardId}`, { headers }).subscribe({
      next: (response: any) => {
        console.log('Score card details:', response);

        // Update weightage
        this.goalsWeightage = response.goals_weightage || 60;
        this.competenciesWeightage = response.competencies_weightage || 25;
        this.valuesWeightage = response.values_weightage || 15;

        // Update score card info
        this.scoreCard = {
          employeeName: response.employee?.full_name || 'Unknown',
          reviewPeriod: response.review_period?.period_name || 'N/A',
          status: response.status || 'planning'
        };

        console.log('[Score Card Details] Loaded score card:', {
          status: this.scoreCard.status,
          employeeName: this.scoreCard.employeeName,
          isPlanningPhase: this.isPlanningPhase()
        });

        // Store employee info for display
        this.employeeInfo = response.employee;
      },
      error: (err) => {
        console.error('Failed to load score card details:', err);
        // Fallback to default
        this.scoreCard = {
          employeeName: 'Unknown',
          reviewPeriod: 'N/A',
          status: 'planning'
        };
      }
    });
  }

  loadGoals() {
    const token = localStorage.getItem('token');
    const headers = new HttpHeaders({
      'Authorization': `Bearer ${token}`
    });

    // Load weightage first
    this.http.get(`${this.apiUrl}/score-cards/${this.scoreCardId}/weightage`, { headers }).subscribe({
      next: (response: any) => {
        this.goalsWeightage = response.goals_weightage || 60;
        this.competenciesWeightage = response.competencies_weightage || 25;
        this.valuesWeightage = response.values_weightage || 15;
      },
      error: (err) => {
        console.error('Failed to load weightage', err);
      }
    });

    // Load goals
    this.http.get(`${this.apiUrl}/score-cards/${this.scoreCardId}/goals`, { headers }).subscribe({
      next: (response: any) => {
        this.goalsWeightage = response.goals_weightage || this.goalsWeightage;
        this.planningProgress = response.planning_progress;

        // Map backend response to frontend format
        this.goals = response.goals.map((goal: any) => ({
          id: goal.id,
          name: goal.goal_name,
          description: goal.description || '',
          successCriteria: goal.success_criteria || '',
          status: goal.status || 'active',
          weight: goal.weight,
          reviewPeriod: 'Q1 2025',
          startDate: goal.start_date || '',
          endDate: goal.end_date || '',
          addedBy: goal.added_by_role
        }));
      },
      error: (err) => {
        console.error('Failed to load goals', err);
        // Keep empty array if error
        this.goals = [];
      }
    });
  }

  updateWeightage() {
    const total = this.goalsWeightage + this.competenciesWeightage + this.valuesWeightage;
    if (total !== 100) {
      alert(`Total weightage must equal 100%. Current total: ${total}%`);
      return;
    }

    const token = localStorage.getItem('token');
    const headers = new HttpHeaders({
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    });

    this.http.put(`${this.apiUrl}/score-cards/${this.scoreCardId}/weightage`, {
      goals_weightage: this.goalsWeightage,
      competencies_weightage: this.competenciesWeightage,
      values_weightage: this.valuesWeightage
    }, { headers }).subscribe({
      next: (response: any) => {
        alert('Weightage updated successfully!');
      },
      error: (err) => {
        console.error('Failed to update weightage', err);
        alert('Error: ' + (err.error?.error || 'Failed to update weightage'));
      }
    });
  }

  getTotalWeight(): number {
    return this.goals.reduce((total, goal) => total + goal.weight, 0);
  }

  isPlanningPhase(): boolean {
    if (!this.scoreCard) {
      console.log('[Planning Phase Check] No score card loaded');
      return false;
    }
    const planningStatuses = ['planning', 'Plan Started', 'Planning in Progress', 'Pending Employee Acceptance', 'pending_acceptance'];
    const isPlanning = planningStatuses.includes(this.scoreCard.status);
    console.log('[Planning Phase Check] Status:', this.scoreCard.status, 'Is Planning:', isPlanning);
    return isPlanning;
  }

  isPendingHrReview(): boolean {
    if (!this.scoreCard) return false;
    // Shows finalize button when manager has sent for HR review or employee has accepted
    return this.scoreCard.status === 'pending_hr_review' || this.scoreCard.status === 'pending_hr_finalization';
  }

  isPendingHrFinalization(): boolean {
    if (!this.scoreCard) return false;
    return this.scoreCard.status === 'pending_hr_finalization';
  }

  getGoalsByRole(role: 'HR' | 'Manager' | 'Employee'): Goal[] {
    return this.goals.filter(goal => goal.addedBy === role);
  }

  getGoalsWeightByRole(role: 'HR' | 'Manager' | 'Employee'): number {
    return this.getGoalsByRole(role).reduce((total, goal) => total + goal.weight, 0);
  }

  canSendForAcceptance(): boolean {
    // Check if total goal weight equals goals weightage
    // Note: Button is already inside *ngIf="isPlanningPhase()" so we don't need to check that again
    const totalGoalWeight = this.getTotalWeight();
    const goalsMatch = totalGoalWeight === this.goalsWeightage;
    const totalWeightage = this.getTotalWeightage();
    const totalWeightageValid = Math.abs(totalWeightage - 100) < 0.01; // Allow small floating point differences
    
    // Debug logging
    console.log('canSendForAcceptance check:', {
      totalGoalWeight,
      goalsWeightage: this.goalsWeightage,
      goalsMatch,
      totalWeightage,
      totalWeightageValid,
      result: goalsMatch && totalWeightageValid
    });
    
    return goalsMatch && totalWeightageValid;
  }

  getTotalWeightage(): number {
    return this.goalsWeightage + this.competenciesWeightage + this.valuesWeightage;
  }

  onWeightageChange() {
    // Auto-adjust other sliders to maintain 100% total
    const total = this.getTotalWeightage();
    if (total > 100) {
      const excess = total - 100;
      if (this.competenciesWeightage > 0) {
        this.competenciesWeightage = Math.max(0, this.competenciesWeightage - excess);
      }
      if (this.valuesWeightage > 0 && this.getTotalWeightage() > 100) {
        this.valuesWeightage = Math.max(0, this.valuesWeightage - (this.getTotalWeightage() - 100));
      }
    }
  }

  finalizeScoreCard() {
    if (!confirm('Are you sure you want to finalize this score card? This will complete the planning phase.')) {
      return;
    }

    const token = localStorage.getItem('token');
    if (!token) {
      alert('Not authenticated');
      return;
    }

    const headers = new HttpHeaders({
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    });

    this.http.post(`${this.apiUrl}/score-cards/${this.scoreCardId}/finalize`, {}, { headers }).subscribe({
      next: (response: any) => {
        alert('Score card finalized successfully! Planning phase completed.');
        this.loadScoreCardDetails(); // Reload to reflect status change
      },
      error: (err) => {
        console.error('Failed to finalize score card:', err);
        alert('Error: ' + (err.error?.error || 'Failed to finalize score card. Please try again.'));
      }
    });
  }

  sendForEmployeeAcceptance() {
    if (!this.canSendForAcceptance()) {
      alert(`Total goal weight must equal ${this.goalsWeightage}%. Current: ${this.getTotalWeight()}%`);
      return;
    }

    const token = localStorage.getItem('token');
    const headers = new HttpHeaders({
      'Authorization': `Bearer ${token}`
    });

    this.http.post(`${this.apiUrl}/score-cards/${this.scoreCardId}/send-for-acceptance`, {}, { headers }).subscribe({
      next: (response: any) => {
        alert('Score card sent for employee acceptance!');
        // Reload score card to get updated status
        this.loadScoreCardDetails();
      },
      error: (err) => {
        console.error('Failed to send for acceptance', err);
        alert('Error: ' + (err.error?.error || 'Failed to send for acceptance'));
      }
    });
  }

  loadPlanningComments() {
    const token = localStorage.getItem('token');
    if (!token || !this.scoreCardId) {
      console.log('[Planning Comments] Missing token or scoreCardId');
      return;
    }

    const headers = new HttpHeaders({
      'Authorization': `Bearer ${token}`
    });

    console.log('[Planning Comments] Loading comments for score card:', this.scoreCardId);
    this.http.get(`${this.apiUrl}/score-cards/${this.scoreCardId}/comments`, { headers }).subscribe({
      next: (comments: any) => {
        console.log('[Planning Comments] API Response:', comments);
        // Map API response to PlanningComment format
        this.planningComments = (comments || []).map((c: any) => ({
          id: c.id,
          role: c.role || c.user?.role || 'HR',
          text: c.text || c.comment_text,
          timestamp: new Date(c.timestamp || c.created_at)
        }));
        console.log('[Planning Comments] Mapped comments:', this.planningComments);
      },
      error: (err) => {
        console.error('[Planning Comments] Failed to load:', err);
        console.error('[Planning Comments] Error details:', err.error);
        // Keep empty array if error - don't break existing functionality
        this.planningComments = [];
      }
    });
  }

  addComment() {
    if (!this.newComment.trim() || !this.scoreCardId) return;

    const token = localStorage.getItem('token');
    if (!token) {
      alert('Not authenticated');
      return;
    }

    const headers = new HttpHeaders({
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    });

    this.http.post(`${this.apiUrl}/score-cards/${this.scoreCardId}/comments`, {
      text: this.newComment.trim()
    }, { headers }).subscribe({
      next: (response: any) => {
        // Reload comments to get updated list with proper formatting
        this.loadPlanningComments();
        this.newComment = '';
      },
      error: (err) => {
        console.error('Failed to add comment:', err);
        alert('Error: ' + (err.error?.error || 'Failed to add comment'));
      }
    });
  }

  loadCompetencies() {
    const token = localStorage.getItem('token');
    if (!token || !this.scoreCardId) return;

    const headers = new HttpHeaders({
      'Authorization': `Bearer ${token}`
    });

    this.http.get(`${this.apiUrl}/score-cards/${this.scoreCardId}/competencies`, { headers }).subscribe({
      next: (competencies: any) => {
        // Map API response to Competency interface format
        this.competencies = (competencies || []).map((c: any) => ({
          name: c.name || '',
          description: c.description || '',
          minLevel: c.min_proficiency_level || c.library_item?.min_proficiency_level || 1,
          maxLevel: c.max_proficiency_level || c.library_item?.max_proficiency_level || 5
        }));
      },
      error: (err) => {
        console.error('Failed to load competencies:', err);
        // Keep empty array if error - don't break existing functionality
        this.competencies = [];
      }
    });
  }

  loadValues() {
    const token = localStorage.getItem('token');
    if (!token || !this.scoreCardId) return;

    const headers = new HttpHeaders({
      'Authorization': `Bearer ${token}`
    });

    this.http.get(`${this.apiUrl}/score-cards/${this.scoreCardId}/values`, { headers }).subscribe({
      next: (values: any) => {
        // Map API response to Value interface format
        this.values = (values || []).map((v: any) => ({
          name: v.name || '',
          description: v.description || ''
        }));
      },
      error: (err) => {
        console.error('Failed to load values:', err);
        // Keep empty array if error - don't break existing functionality
        this.values = [];
      }
    });
  }

  getRoleBadgeClass(role: string): string {
    switch (role) {
      case 'HR':
        return 'badge-hr';
      case 'Manager':
        return 'badge-manager';
      case 'Employee':
        return 'badge-employee';
      default:
        return '';
    }
  }

  getGoalRowClass(addedBy: string): string {
    switch (addedBy) {
      case 'HR':
        return 'goal-row-hr';
      case 'Manager':
        return 'goal-row-manager';
      case 'Employee':
        return 'goal-row-employee';
      default:
        return '';
    }
  }

  toggleSidebar() {
    this.isSidebarCollapsed = !this.isSidebarCollapsed;
  }

  navigateToDashboard() {
    this.router.navigate(['/hr-dashboard']);
  }

  navigateToPlanning() {
    this.router.navigate(['/planning']);
  }

  navigateToScoreCards() {
    this.router.navigate(['/score-cards']);
  }

  navigateToReviewPeriod() {
    this.router.navigate(['/review-period']);
  }

  navigateToEvaluation() {
    this.router.navigate(['/evaluation-periods']);
  }

  acceptGoal(goal: Goal) {
    if (!confirm(`Are you sure you want to accept the goal "${goal.name}"?`)) {
      return;
    }

    const token = localStorage.getItem('token');
    if (!token) {
      alert('Not authenticated');
      return;
    }

    const headers = new HttpHeaders({
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    });

    // Update goal status to 'accepted'
    this.http.put(`${this.apiUrl}/goals/${goal.id}`, {
      status: 'accepted'
    }, { headers }).subscribe({
      next: (response: any) => {
        alert(`Goal "${goal.name}" accepted successfully!`);
        this.loadGoals(); // Reload goals to reflect status change
        // Auto-add comment
        const employeeName = this.scoreCard?.employeeName || 'employee';
        this.addAutoComment('HR', `HR accepted goal for ${employeeName}: ${goal.name}`);
      },
      error: (err) => {
        console.error('Failed to accept goal:', err);
        alert('Error: ' + (err.error?.error || 'Failed to accept goal'));
      }
    });
  }

  rejectGoal(goal: Goal) {
    const reason = prompt(`Please provide a reason for rejecting the goal "${goal.name}":`);
    if (!reason || !reason.trim()) {
      return;
    }

    const token = localStorage.getItem('token');
    if (!token) {
      alert('Not authenticated');
      return;
    }

    const headers = new HttpHeaders({
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    });

    // Update goal status to 'rejected'
    this.http.put(`${this.apiUrl}/goals/${goal.id}`, {
      status: 'rejected'
    }, { headers }).subscribe({
      next: (response: any) => {
        alert(`Goal "${goal.name}" rejected.`);
        this.loadGoals(); // Reload goals to reflect status change
        // Auto-add comment
        const employeeName = this.scoreCard?.employeeName || 'employee';
        this.addAutoComment('HR', `HR rejected goal for ${employeeName}: ${goal.name}. Reason: ${reason}`);
      },
      error: (err) => {
        console.error('Failed to reject goal:', err);
        alert('Error: ' + (err.error?.error || 'Failed to reject goal'));
      }
    });
  }

  acceptScoreCard() {
    if (this.scoreCard) {
      this.scoreCard.status = 'Plan Finalized';
      console.log('Score card accepted');
      // In a real app, save to backend
    }
  }

  rejectScoreCard() {
    if (this.scoreCard) {
      this.scoreCard.status = 'Plan Started';
      console.log('Score card rejected');
      // In a real app, save to backend
    }
  }

  showAcceptRejectButtons(): boolean {
    // Show accept/reject buttons for Manager and Employee goals when HR is viewing
    // HR can approve/reject goals added by Manager or Employee
    return this.isPlanningPhase() && this.goals.some(goal => 
      goal.addedBy === 'Manager' || goal.addedBy === 'Employee'
    );
  }

  openAddGoalModal() {
    console.log('[DEBUG] openAddGoalModal called');
    console.log('[DEBUG] Setting showAddGoalModal to true');
    this.showAddGoalModal = true;
    console.log('[DEBUG] showAddGoalModal is now:', this.showAddGoalModal);
    this.loadLibraryGoals();
    this.resetGoalForm();
    console.log('[DEBUG] Modal should be visible now');
  }

  closeAddGoalModal() {
    this.showAddGoalModal = false;
    this.resetGoalForm();
  }

  resetGoalForm() {
    this.newGoal = {
      name: '',
      description: '',
      status: '',
      weight: 0,
      startDate: '',
      endDate: '',
      deadlineDate: ''
    };
    this.selectedLibraryGoal = '';
  }

  loadLibraryGoals() {
    this.isLoadingLibraryGoals = true;
    this.goalsLibraryService.getAllGoals().subscribe({
      next: (goals: any) => {
        this.libraryGoals = goals || [];
        this.isLoadingLibraryGoals = false;
      },
      error: (err) => {
        console.error('Failed to load library goals:', err);
        this.libraryGoals = [];
        this.isLoadingLibraryGoals = false;
      }
    });
  }

  onLibraryGoalSelected() {
    if (this.selectedLibraryGoal) {
      const goal = this.libraryGoals.find(g => g.id === +this.selectedLibraryGoal);
      if (goal) {
        this.newGoal.name = goal.goal_name || goal.name;
        this.newGoal.description = goal.description || '';
        this.newGoal.weight = goal.suggested_weight ? parseInt(goal.suggested_weight) : 0;
      }
    } else {
      this.newGoal.name = '';
      this.newGoal.description = '';
      this.newGoal.weight = 0;
    }
  }

  addGoal() {
    if (!this.newGoal.name || !this.newGoal.weight) {
      alert('Please fill in goal name and weight');
      return;
    }

    if (!this.scoreCardId) {
      alert('No score card ID found');
      return;
    }

    const token = localStorage.getItem('token');
    if (!token) {
      alert('Not authenticated');
      return;
    }

    const headers = new HttpHeaders({
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    });

    const payload: any = {
      goal_name: this.newGoal.name,
      description: this.newGoal.description || null,
      weight: this.newGoal.weight
    };

    if (this.selectedLibraryGoal) {
      payload.library_goal_id = parseInt(this.selectedLibraryGoal);
    }

    if (this.newGoal.startDate) payload.start_date = this.newGoal.startDate;
    if (this.newGoal.endDate) payload.end_date = this.newGoal.endDate;
    if (this.newGoal.deadlineDate) payload.deadline_date = this.newGoal.deadlineDate;
    if (this.newGoal.status) payload.status = this.newGoal.status;

    this.http.post(`${this.apiUrl}/score-cards/${this.scoreCardId}/goals`, payload, { headers })
      .subscribe({
        next: (response: any) => {
          alert('Goal added successfully!');
          this.closeAddGoalModal();
          this.loadGoals(); // Reload goals list
          // Auto-add comment with employee name
          const employeeName = this.scoreCard?.employeeName || 'employee';
          this.addAutoComment('HR', `HR added - goal for ${employeeName}: ${this.newGoal.name}`);
        },
        error: (err) => {
          console.error('Error adding goal:', err);
          alert(err.error?.error || 'Failed to add goal. Please try again.');
        }
      });
  }

  // Competency Modal Methods
  openAddCompetencyModal() {
    this.showAddCompetencyModal = true;
    this.loadLibraryCompetencies();
    this.resetCompetencyForm();
  }

  closeAddCompetencyModal() {
    this.showAddCompetencyModal = false;
    this.resetCompetencyForm();
  }

  resetCompetencyForm() {
    this.newCompetency = {
      name: '',
      description: '',
      targetLevel: ''
    };
    this.selectedLibraryCompetency = '';
  }

  loadLibraryCompetencies() {
    const token = localStorage.getItem('token');
    if (!token) return;

    this.isLoadingLibraryCompetencies = true;
    const headers = new HttpHeaders({
      'Authorization': `Bearer ${token}`
    });

    this.http.get(`${this.apiUrl}/competencies-library`, { headers }).subscribe({
      next: (response: any) => {
        this.libraryCompetencies = response.competencies || [];
        this.isLoadingLibraryCompetencies = false;
      },
      error: (err) => {
        console.error('Failed to load library competencies:', err);
        this.libraryCompetencies = [];
        this.isLoadingLibraryCompetencies = false;
      }
    });
  }

  onLibraryCompetencySelected() {
    if (this.selectedLibraryCompetency) {
      const comp = this.libraryCompetencies.find(c => c.id === +this.selectedLibraryCompetency);
      if (comp) {
        this.newCompetency.name = comp.competency_name || comp.name;
        this.newCompetency.description = comp.description || '';
        this.newCompetency.targetLevel = comp.target_level || '';
      }
    } else {
      this.resetCompetencyForm();
    }
  }

  addCompetency() {
    if (!this.newCompetency.name) {
      alert('Please fill in competency name');
      return;
    }

    if (!this.scoreCardId) {
      alert('No score card ID found');
      return;
    }

    const token = localStorage.getItem('token');
    if (!token) {
      alert('Not authenticated');
      return;
    }

    const headers = new HttpHeaders({
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    });

    const payload: any = {
      name: this.newCompetency.name,
      description: this.newCompetency.description || null,
      target_level: this.newCompetency.targetLevel || null
    };

    if (this.selectedLibraryCompetency) {
      payload.library_id = parseInt(this.selectedLibraryCompetency);
    }

    this.http.post(`${this.apiUrl}/score-cards/${this.scoreCardId}/competencies`, payload, { headers })
      .subscribe({
        next: (response: any) => {
          alert('Competency added successfully!');
          this.closeAddCompetencyModal();
          this.loadCompetencies(); // Reload competencies list
          // Auto-add comment with employee name
          const employeeName = this.scoreCard?.employeeName || 'employee';
          this.addAutoComment('HR', `HR added - competency for ${employeeName}: ${this.newCompetency.name}`);
        },
        error: (err) => {
          console.error('Error adding competency:', err);
          alert(err.error?.error || 'Failed to add competency. Please try again.');
        }
      });
  }

  // Value Modal Methods
  openAddValueModal() {
    this.showAddValueModal = true;
    this.loadLibraryValues();
    this.resetValueForm();
  }

  closeAddValueModal() {
    this.showAddValueModal = false;
    this.resetValueForm();
  }

  resetValueForm() {
    this.newValue = {
      name: '',
      description: ''
    };
    this.selectedLibraryValue = '';
  }

  loadLibraryValues() {
    const token = localStorage.getItem('token');
    if (!token) return;

    this.isLoadingLibraryValues = true;
    const headers = new HttpHeaders({
      'Authorization': `Bearer ${token}`
    });

    this.http.get(`${this.apiUrl}/values-library`, { headers }).subscribe({
      next: (response: any) => {
        this.libraryValues = response.values || [];
        this.isLoadingLibraryValues = false;
      },
      error: (err) => {
        console.error('Failed to load library values:', err);
        this.libraryValues = [];
        this.isLoadingLibraryValues = false;
      }
    });
  }

  onLibraryValueSelected() {
    if (this.selectedLibraryValue) {
      const val = this.libraryValues.find(v => v.id === +this.selectedLibraryValue);
      if (val) {
        this.newValue.name = val.value_name || val.name;
        this.newValue.description = val.description || '';
      }
    } else {
      this.resetValueForm();
    }
  }

  addValue() {
    if (!this.newValue.name) {
      alert('Please fill in value name');
      return;
    }

    if (!this.scoreCardId) {
      alert('No score card ID found');
      return;
    }

    const token = localStorage.getItem('token');
    if (!token) {
      alert('Not authenticated');
      return;
    }

    const headers = new HttpHeaders({
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    });

    const payload: any = {
      name: this.newValue.name,
      description: this.newValue.description || null
    };

    if (this.selectedLibraryValue) {
      payload.library_id = parseInt(this.selectedLibraryValue);
    }

    this.http.post(`${this.apiUrl}/score-cards/${this.scoreCardId}/values`, payload, { headers })
      .subscribe({
        next: (response: any) => {
          alert('Value added successfully!');
          this.closeAddValueModal();
          this.loadValues(); // Reload values list
          // Auto-add comment with employee name
          const employeeName = this.scoreCard?.employeeName || 'employee';
          this.addAutoComment('HR', `HR added - value for ${employeeName}: ${this.newValue.name}`);
        },
        error: (err) => {
          console.error('Error adding value:', err);
          alert(err.error?.error || 'Failed to add value. Please try again.');
        }
      });
  }

  // Helper method to auto-add comments
  addAutoComment(role: string, text: string) {
    if (!this.scoreCardId) return;

    const token = localStorage.getItem('token');
    if (!token) return;

    const headers = new HttpHeaders({
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    });

    this.http.post(`${this.apiUrl}/score-cards/${this.scoreCardId}/comments`, {
      text: text
    }, { headers }).subscribe({
      next: () => {
        this.loadPlanningComments(); // Reload comments
      },
      error: (err) => {
        console.error('Failed to add auto-comment:', err);
        // Don't show error to user - this is a background operation
      }
    });
  }

  signOut() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    this.router.navigate(['/login']);
  }
}

