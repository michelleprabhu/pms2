import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, ActivatedRoute } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { EvaluationService } from '../../services/evaluation.service';
import { ReviewPeriodCheckModalComponent } from '../../components/review-period-check-modal/review-period-check-modal';

interface Goal {
  id: number; // This is goal_id
  ratingId?: number; // This is the rating record id
  name: string;
  type: string;
  weight: number;
  employeeComments: string;
  employeeRating: number | null;
}

interface Competency {
  id: number; // This is competency_id
  ratingId?: number;
  name: string;
  description: string;
  minProficiency: string;
  maxProficiency: string;
  employeeComments: string;
  employeeRating: number | null;
}

interface Value {
  id: number; // This is value_id
  ratingId?: number;
  name: string;
  employeeComments: string;
  employeeRating: number | null;
}

@Component({
  selector: 'app-employee-self-evaluation-details',
  standalone: true,
  imports: [CommonModule, FormsModule, ReviewPeriodCheckModalComponent],
  templateUrl: './employee-self-evaluation-details.html',
  styleUrls: ['./employee-self-evaluation-details.css']
})
export class EmployeeSelfEvaluationDetailsComponent implements OnInit {
  isSidebarCollapsed = false;
  activeTab: string = 'goals';
  employeeName = '';
  scoreCardId: number = 0;
  evaluationId: number = 0;
  isLoading = false;

  // Score card weightages from backend
  goalsWeightage: number = 0;
  competenciesWeightage: number = 0;
  valuesWeightage: number = 0;

  reviewPeriodInfo = {
    name: '',
    startDate: '',
    endDate: '',
    status: ''
  };

  goals: Goal[] = [];
  competencies: Competency[] = [];
  values: Value[] = [];

  // Review period check modal
  showReviewPeriodModal: boolean = false;
  reviewPeriodData: { name: string; endDate: string } | null = null;
  private apiUrl = 'http://localhost:5003/api';

  constructor(
    private router: Router,
    private route: ActivatedRoute,
    private evaluationService: EvaluationService,
    private http: HttpClient
  ) { }

  ngOnInit() {
    this.route.queryParams.subscribe(params => {
      if (params['id']) {
        this.scoreCardId = +params['id'];
        this.initializeEvaluation();
      }
    });
  }

  initializeEvaluation() {
    this.isLoading = true;
    
    // First, fetch score card to get review period data
    const token = localStorage.getItem('token');
    if (!token) {
      alert('Not authenticated');
      this.isLoading = false;
      return;
    }
    
    const headers = new HttpHeaders({
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    });
    
    // Fetch score card to get review period info
    this.http.get<any>(`${this.apiUrl}/score-cards/${this.scoreCardId}`, { headers }).subscribe({
      next: (scoreCard: any) => {
        const reviewPeriod = scoreCard.review_period;
        if (reviewPeriod && reviewPeriod.end_date) {
          const periodEnded = this.checkReviewPeriodEnded(reviewPeriod.end_date);
          
          if (!periodEnded) {
            // Show modal instead of initializing
            this.reviewPeriodData = {
              name: reviewPeriod.period_name || 'Unknown',
              endDate: reviewPeriod.end_date
            };
            this.showReviewPeriodModal = true;
            this.isLoading = false;
            return;
          }
        }
        
        // Proceed with initialization if period ended or no end date
        this.proceedWithInitialization(headers);
      },
      error: (err) => {
        console.error('Failed to load score card:', err);
        // If we can't check, proceed anyway (for testing)
        this.proceedWithInitialization(headers);
      }
    });
  }

  proceedWithInitialization(headers: HttpHeaders) {
    this.evaluationService.initializeEvaluation(this.scoreCardId).subscribe({
      next: (response: any) => {
        this.evaluationId = response.id;
        this.loadEvaluationData();
      },
      error: (err) => {
        console.error('Failed to initialize evaluation:', err);
        this.isLoading = false;
        alert('Error initializing evaluation');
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
    const token = localStorage.getItem('token');
    const headers = new HttpHeaders({
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    });
    this.proceedWithInitialization(headers);
  }

  onModalCancelled() {
    this.showReviewPeriodModal = false;
    this.isLoading = false;
    this.navigateToSelfEvaluation();
  }

  loadEvaluationData() {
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

  mapData(data: any) {
    // Extract weightages from score card
    if (data.score_card) {
      this.goalsWeightage = data.score_card.goals_weightage || 0;
      this.competenciesWeightage = data.score_card.competencies_weightage || 0;
      this.valuesWeightage = data.score_card.values_weightage || 0;
    }

    // Extract review period info from evaluation data
    if (data.review_period) {
      this.reviewPeriodInfo = {
        name: data.review_period.period_name || '',
        startDate: data.review_period.start_date ? new Date(data.review_period.start_date).toLocaleDateString() : '',
        endDate: data.review_period.end_date ? new Date(data.review_period.end_date).toLocaleDateString() : '',
        status: data.review_period.status || data.evaluation.status || ''
      };
    } else {
      this.reviewPeriodInfo.status = data.evaluation.status;
    }

    // Map Goals (no type distinction - display all together)
    this.goals = data.goals.map((g: any) => ({
      id: g.goal_id,
      ratingId: g.id,
      name: g.goal_name,
      type: 'Goal',
      weight: g.weight,
      employeeComments: g.employee_comments || '',
      employeeRating: g.employee_rating
    }));

    // Map Competencies
    this.competencies = data.competencies.map((c: any) => ({
      id: c.competency_id,
      ratingId: c.id,
      name: c.competency_name,
      description: '', // Backend rating doesn't include description, might need to fetch or include in to_dict
      minProficiency: '',
      maxProficiency: '',
      employeeComments: c.employee_comments || '',
      employeeRating: c.employee_rating
    }));

    // Map Values
    this.values = data.values.map((v: any) => ({
      id: v.value_id,
      ratingId: v.id,
      name: v.value_name,
      employeeComments: v.employee_comments || '',
      employeeRating: v.employee_rating
    }));
  }

  toggleSidebar() {
    this.isSidebarCollapsed = !this.isSidebarCollapsed;
  }

  setActiveTab(tab: string) {
    this.activeTab = tab;
  }

  getGoalsByType(type: string): Goal[] {
    // Since we don't distinguish types yet, return all for now or filter if we add type
    return this.goals;
  }

  getWeightedAverageRating(): string {
    const weightedSum = this.goals
      .filter(goal => goal.employeeRating !== null)
      .reduce((sum, goal) => sum + (goal.employeeRating! * goal.weight), 0);

    const totalWeight = this.goals
      .filter(goal => goal.employeeRating !== null)
      .reduce((sum, goal) => sum + goal.weight, 0);

    if (totalWeight === 0) return 'N/A';
    return (weightedSum / totalWeight).toFixed(2);
  }

  calculateAverageRating(items: (Competency | Value)[]): string {
    const ratedItems = items.filter(item => item.employeeRating !== null);
    if (ratedItems.length === 0) return 'N/A';
    const totalRating = ratedItems.reduce((sum, item) => sum + item.employeeRating!, 0);
    return (totalRating / ratedItems.length).toFixed(2);
  }

  async saveSelfEvaluation() {
    if (!this.evaluationId) return;

    try {
      // Save Goals
      for (const goal of this.goals) {
        if (goal.employeeRating !== null || goal.employeeComments) {
          await this.evaluationService.rateGoal(this.evaluationId, goal.id, {
            rating: goal.employeeRating || undefined,
            comments: goal.employeeComments
          }).toPromise();
        }
      }

      // Save Competencies
      for (const comp of this.competencies) {
        if (comp.employeeRating !== null || comp.employeeComments) {
          await this.evaluationService.rateCompetency(this.evaluationId, comp.id, {
            rating: comp.employeeRating || undefined,
            comments: comp.employeeComments
          }).toPromise();
        }
      }

      // Save Values
      for (const val of this.values) {
        if (val.employeeRating !== null || val.employeeComments) {
          await this.evaluationService.rateValue(this.evaluationId, val.id, {
            rating: val.employeeRating || undefined,
            comments: val.employeeComments
          }).toPromise();
        }
      }

      // Submit
      await this.evaluationService.submitEvaluation(this.evaluationId).toPromise();

      alert('Self evaluation saved and submitted successfully!');
      this.loadEvaluationData(); // Refresh data
    } catch (err) {
      console.error('Error saving evaluation:', err);
      alert('Failed to save evaluation');
    }
  }

  navigateToDashboard() {
    this.router.navigate(['/employee-dashboard']);
  }

  navigateToSelfEvaluation() {
    this.router.navigate(['/employee-self-evaluation']);
  }

  navigateToMyScoreCard() {
    this.router.navigate(['/employee-score-cards']);
  }

  navigateToRatings() {
    this.router.navigate(['/employee-ratings']);
  }

  // ============ SCORING CALCULATIONS ============

  // Calculate individual goal score: (Rating / 5) × Goal Weight
  getGoalScore(goal: Goal): number {
    if (!goal.employeeRating) return 0;
    return (goal.employeeRating / 5) * goal.weight;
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
    if (!comp.employeeRating) return 0;
    const weight = this.getCompetencyWeight();
    return (comp.employeeRating / 5) * weight;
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
    if (!val.employeeRating) return 0;
    const weight = this.getValueWeight();
    return (val.employeeRating / 5) * weight;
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

