import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, ActivatedRoute } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { EvaluationService } from '../../services/evaluation.service';
import { ReviewPeriodCheckModalComponent } from '../../components/review-period-check-modal/review-period-check-modal';

interface Goal {
  id: number;
  ratingId?: number;
  name: string;
  weight: number;
  employeeComments: string;
  employeeRating: number | null;
  managerComments: string;
  managerRating: number | null;
  hrComments: string;
  hrRating: number | null;
}

interface Competency {
  id: number;
  ratingId?: number;
  name: string;
  description: string;
  minProficiency: string;
  maxProficiency: string;
  employeeComments: string;
  employeeRating: number | null;
  managerComments: string;
  managerRating: number | null;
  hrComments: string;
  hrRating: number | null;
}

interface Value {
  id: number;
  ratingId?: number;
  name: string;
  employeeComments: string;
  employeeRating: number | null;
  managerComments: string;
  managerRating: number | null;
  hrComments: string;
  hrRating: number | null;
}

@Component({
  selector: 'app-manager-evaluation-details',
  standalone: true,
  imports: [CommonModule, FormsModule, ReviewPeriodCheckModalComponent],
  templateUrl: './manager-evaluation-details.html',
  styleUrls: ['./manager-evaluation-details.css']
})
export class ManagerEvaluationDetailsComponent implements OnInit {
  isSidebarCollapsed = false;
  activeTab: string = 'goals';
  evaluationId: number = 0;
  isLoading = false;
  userName = '';
  private apiUrl = 'http://localhost:5003/api';

  employeeInfo = {
    name: '',
    reviewPeriod: '',
    status: '',
    createdOn: ''
  };

  // Score card weightages from backend
  goalsWeightage: number = 0;
  competenciesWeightage: number = 0;
  valuesWeightage: number = 0;

  goals: Goal[] = [];
  competencies: Competency[] = [];
  values: Value[] = [];

  // Review period check modal
  showReviewPeriodModal: boolean = false;
  reviewPeriodData: { name: string; endDate: string } | null = null;
  periodId: number | null = null;

  constructor(
    private router: Router,
    private route: ActivatedRoute,
    private evaluationService: EvaluationService,
    private http: HttpClient
  ) { }

  ngOnInit() {
    this.loadUserName();
    this.route.queryParams.subscribe(params => {
      if (params['id']) {
        this.evaluationId = +params['id'];
        this.periodId = params['periodId'] ? +params['periodId'] : null;
        this.loadEvaluationData();
      }
    });
  }

  loadUserName() {
    const token = localStorage.getItem('token');
    if (!token) {
      this.userName = 'Manager';
      return;
    }

    const headers = new HttpHeaders({
      'Authorization': `Bearer ${token}`
    });

    this.http.get(`${this.apiUrl}/current-user`, { headers }).subscribe({
      next: (user: any) => {
        if (user.employee && user.employee.full_name) {
          this.userName = user.employee.full_name;
        } else if (user.username) {
          this.userName = user.username;
        } else if (user.email) {
          this.userName = user.email.split('@')[0];
        } else {
          this.userName = 'Manager';
        }
      },
      error: (err) => {
        console.error('Failed to load user data:', err);
        this.userName = 'Manager';
      }
    });
  }

  loadEvaluationData() {
    this.isLoading = true;
    this.evaluationService.getEvaluation(this.evaluationId).subscribe({
      next: (data: any) => {
        // Check review period before allowing evaluation
        if (data.review_period && data.review_period.end_date) {
          const periodEnded = this.checkReviewPeriodEnded(data.review_period.end_date);
          
          if (!periodEnded) {
            // Show modal instead of loading data
            this.reviewPeriodData = {
              name: data.review_period.period_name || 'Unknown',
              endDate: data.review_period.end_date
            };
            this.showReviewPeriodModal = true;
            this.isLoading = false;
            return;
          }
        }
        
        // Proceed with loading evaluation data if period ended or no end date
        this.mapData(data);
        this.isLoading = false;
      },
      error: (err) => {
        console.error('Failed to load evaluation data:', err);
        this.isLoading = false;
      }
    });
  }

  checkReviewPeriodEnded(endDate: string): boolean {
    if (!endDate) return true; // Allow if no end date (for testing)
    const endDateObj = new Date(endDate);
    const today = new Date();
    today.setHours(0, 0, 0, 0); // Reset time for date-only comparison
    return endDateObj <= today;
  }

  onBypassConfirmed() {
    this.showReviewPeriodModal = false;
    this.isLoading = true;
    // Reload evaluation data
    this.evaluationService.getEvaluation(this.evaluationId).subscribe({
      next: (data: any) => {
        this.mapData(data);
        this.isLoading = false;
      },
      error: (err) => {
        console.error('Failed to load evaluation data:', err);
        this.isLoading = false;
      }
    });
  }

  onModalCancelled() {
    this.showReviewPeriodModal = false;
    this.isLoading = false;
    this.router.navigate(['/manager-evaluation'], { 
      queryParams: this.periodId ? { periodId: this.periodId } : {} 
    });
  }

  mapData(data: any) {
    // Extract weightages from score card
    if (data.score_card) {
      this.goalsWeightage = data.score_card.goals_weightage || 0;
      this.competenciesWeightage = data.score_card.competencies_weightage || 0;
      this.valuesWeightage = data.score_card.values_weightage || 0;
    }

    // Extract employee info from evaluation data
    if (data.employee) {
      this.employeeInfo.name = data.employee.full_name || 'Unknown';
    }
    
    // Extract review period info
    if (data.review_period) {
      this.employeeInfo.reviewPeriod = data.review_period.period_name || 'N/A';
    }
    
    this.employeeInfo.status = data.evaluation.status;
    this.employeeInfo.createdOn = data.evaluation.created_at ? new Date(data.evaluation.created_at).toLocaleDateString() : 'N/A';

    // Map Goals
    this.goals = data.goals.map((g: any) => ({
      id: g.goal_id,
      ratingId: g.id,
      name: g.goal_name,
      weight: g.weight,
      employeeComments: g.employee_comments || '',
      employeeRating: g.employee_rating,
      managerComments: g.manager_comments || '',
      managerRating: g.manager_rating,
      hrComments: g.hr_comments || '',
      hrRating: g.hr_rating
    }));

    // Map Competencies
    this.competencies = data.competencies.map((c: any) => ({
      id: c.competency_id,
      ratingId: c.id,
      name: c.competency_name,
      description: '',
      minProficiency: '',
      maxProficiency: '',
      employeeComments: c.employee_comments || '',
      employeeRating: c.employee_rating,
      managerComments: c.manager_comments || '',
      managerRating: c.manager_rating,
      hrComments: c.hr_comments || '',
      hrRating: c.hr_rating
    }));

    // Map Values
    this.values = data.values.map((v: any) => ({
      id: v.value_id,
      ratingId: v.id,
      name: v.value_name,
      employeeComments: v.employee_comments || '',
      employeeRating: v.employee_rating,
      managerComments: v.manager_comments || '',
      managerRating: v.manager_rating,
      hrComments: v.hr_comments || '',
      hrRating: v.hr_rating
    }));
  }

  toggleSidebar() {
    this.isSidebarCollapsed = !this.isSidebarCollapsed;
  }

  setActiveTab(tab: string) {
    this.activeTab = tab;
  }

  calculateAverageRating(items: (Competency | Value)[]): string {
    const ratings = items.filter(item => item.managerRating !== null).map(item => item.managerRating!);
    if (ratings.length === 0) return 'N/A';
    const average = ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length;
    return average.toFixed(2);
  }

  getTotalWeight(): number {
    return this.goals.reduce((sum, goal) => sum + goal.weight, 0);
  }

  getWeightedAverageRating(): string {
    const weightedSum = this.goals
      .filter(goal => goal.managerRating !== null)
      .reduce((sum, goal) => sum + (goal.managerRating! * goal.weight), 0);

    const totalWeight = this.goals
      .filter(goal => goal.managerRating !== null)
      .reduce((sum, goal) => sum + goal.weight, 0);

    if (totalWeight === 0) return 'N/A';
    return (weightedSum / totalWeight).toFixed(2);
  }

  navigateToDashboard() {
    this.router.navigate(['/manager-dashboard']);
  }

  navigateToScoreCards() {
    this.router.navigate(['/manager-score-cards']);
  }

  navigateToEvaluation() {
    this.router.navigate(['/manager-evaluation']);
  }

  async saveEvaluation() {
    if (!this.evaluationId) return;

    try {
      // Save Goals
      for (const goal of this.goals) {
        if (goal.managerRating !== null || goal.managerComments) {
          await this.evaluationService.rateGoal(this.evaluationId, goal.id, {
            rating: goal.managerRating || undefined,
            comments: goal.managerComments
          }).toPromise();
        }
      }

      // Save Competencies
      for (const comp of this.competencies) {
        if (comp.managerRating !== null || comp.managerComments) {
          await this.evaluationService.rateCompetency(this.evaluationId, comp.id, {
            rating: comp.managerRating || undefined,
            comments: comp.managerComments
          }).toPromise();
        }
      }

      // Save Values
      for (const val of this.values) {
        if (val.managerRating !== null || val.managerComments) {
          await this.evaluationService.rateValue(this.evaluationId, val.id, {
            rating: val.managerRating || undefined,
            comments: val.managerComments
          }).toPromise();
        }
      }

      // Submit
      await this.evaluationService.submitEvaluation(this.evaluationId).toPromise();

      alert('Manager evaluation saved and submitted successfully!');
      this.loadEvaluationData(); // Refresh data
    } catch (err) {
      console.error('Error saving evaluation:', err);
      alert('Failed to save evaluation');
    }
  }

  // ============ SCORING CALCULATIONS ============

  // Calculate individual goal score: (Rating / 5) × Goal Weight
  // For manager view, use manager rating if available, otherwise employee rating
  getGoalScore(goal: Goal): number {
    const rating = goal.managerRating !== null ? goal.managerRating : goal.employeeRating;
    if (!rating) return 0;
    return (rating / 5) * goal.weight;
  }

  // Calculate total goals score (sum of all individual goal scores)
  getTotalGoalsScore(): number {
    return this.goals.reduce((sum, goal) => sum + this.getGoalScore(goal), 0);
  }

  // Calculate weight per competency (equal distribution)
  getCompetencyWeight(): number {
    if (this.competencies.length === 0) return 0;
    return this.competenciesWeightage / this.competencies.length;
  }

  // Calculate individual competency score
  getCompetencyScore(comp: Competency): number {
    const rating = comp.managerRating !== null ? comp.managerRating : comp.employeeRating;
    if (!rating) return 0;
    const weight = this.getCompetencyWeight();
    return (rating / 5) * weight;
  }

  // Calculate total competencies score
  getTotalCompetenciesScore(): number {
    return this.competencies.reduce((sum, comp) => sum + this.getCompetencyScore(comp), 0);
  }

  // Calculate weight per value (equal distribution)
  getValueWeight(): number {
    if (this.values.length === 0) return 0;
    return this.valuesWeightage / this.values.length;
  }

  // Calculate individual value score
  getValueScore(val: Value): number {
    const rating = val.managerRating !== null ? val.managerRating : val.employeeRating;
    if (!rating) return 0;
    const weight = this.getValueWeight();
    return (rating / 5) * weight;
  }

  // Calculate total values score
  getTotalValuesScore(): number {
    return this.values.reduce((sum, val) => sum + this.getValueScore(val), 0);
  }

  // Calculate final cumulative score
  getFinalCumulativeScore(): number {
    return this.getTotalGoalsScore() + 
           this.getTotalCompetenciesScore() + 
           this.getTotalValuesScore();
  }

  // Format score for display
  formatScore(score: number): string {
    return score.toFixed(2);
  }

  // Calculate percentage for display
  getGoalsPercentage(): number {
    if (this.goalsWeightage === 0) return 0;
    return (this.getTotalGoalsScore() / this.goalsWeightage) * 100;
  }

  getCompetenciesPercentage(): number {
    if (this.competenciesWeightage === 0) return 0;
    return (this.getTotalCompetenciesScore() / this.competenciesWeightage) * 100;
  }

  getValuesPercentage(): number {
    if (this.valuesWeightage === 0) return 0;
    return (this.getTotalValuesScore() / this.valuesWeightage) * 100;
  }

  getFinalPercentage(): number {
    return this.getFinalCumulativeScore();
  }

  signOut() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    this.router.navigate(['/login']);
  }
}

