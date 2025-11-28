import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, ActivatedRoute } from '@angular/router';
import { FormsModule } from '@angular/forms';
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
  selector: 'app-evaluation-details',
  standalone: true,
  imports: [CommonModule, FormsModule, ReviewPeriodCheckModalComponent],
  templateUrl: './evaluation-details.html',
  styleUrls: ['./evaluation-details.css']
})
export class EvaluationDetailsComponent implements OnInit {
  isSidebarCollapsed = false;
  activeTab: string = 'goals';
  evaluationId: number = 0;
  periodId: number | null = null;
  isLoading = false;

  employeeInfo = {
    name: 'Loading...',
    reviewPeriod: 'Loading...',
    status: 'Loading...'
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

  constructor(
    private router: Router,
    private route: ActivatedRoute,
    private evaluationService: EvaluationService
  ) { }

  ngOnInit() {
    this.route.queryParams.subscribe(params => {
      if (params['id']) {
        this.evaluationId = +params['id'];
      }
      if (params['periodId']) {
        this.periodId = +params['periodId'];
      }
      if (this.evaluationId) {
        this.loadEvaluationData();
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
    this.router.navigate(['/evaluation'], { 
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

    // Update employee info from API response
    if (data.employee) {
      this.employeeInfo.name = data.employee.full_name || 'Unknown';
    }
    if (data.review_period) {
      this.employeeInfo.reviewPeriod = data.review_period.period_name || 'Unknown Period';
    }
    this.employeeInfo.status = data.evaluation.status || 'Unknown';

    // Map Goals
    this.goals = (data.goals || []).map((g: any) => ({
      id: g.goal_id,
      ratingId: g.id,
      name: g.goal_name || 'Unknown Goal',
      weight: g.weight || 0,
      employeeComments: g.employee_comments || '',
      employeeRating: g.employee_rating,
      managerComments: g.manager_comments || '',
      managerRating: g.manager_rating,
      hrComments: g.hr_comments || '',
      hrRating: g.hr_rating
    }));

    // Map Competencies
    this.competencies = (data.competencies || []).map((c: any) => ({
      id: c.competency_id,
      ratingId: c.id,
      name: c.competency_name || 'Unknown Competency',
      description: c.description || '',
      minProficiency: c.min_proficiency_level || '',
      maxProficiency: c.max_proficiency_level || '',
      employeeComments: c.employee_comments || '',
      employeeRating: c.employee_rating,
      managerComments: c.manager_comments || '',
      managerRating: c.manager_rating,
      hrComments: c.hr_comments || '',
      hrRating: c.hr_rating
    }));

    // Map Values
    this.values = (data.values || []).map((v: any) => ({
      id: v.value_id,
      ratingId: v.id,
      name: v.value_name || 'Unknown Value',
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

  navigateToDashboard() {
    this.router.navigate(['/hr-dashboard']);
  }

  navigateToReviewPeriods() {
    this.router.navigate(['/review-period']);
  }

  navigateToPlanning() {
    this.router.navigate(['/planning']);
  }

  navigateToScoreCards() {
    this.router.navigate(['/score-cards']);
  }

  navigateToEvaluation() {
    if (this.periodId) {
      this.router.navigate(['/evaluation'], { queryParams: { periodId: this.periodId } });
    } else {
      this.router.navigate(['/evaluation-periods']);
    }
  }

  setActiveTab(tab: string) {
    this.activeTab = tab;
  }

  calculateAverageRating(items: (Goal | Competency | Value)[]): string {
    const ratings = items.filter(item => item.hrRating !== null).map(item => item.hrRating!);
    if (ratings.length === 0) return 'N/A';
    const average = ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length;
    return average.toFixed(2);
  }

  getTotalWeight(): number {
    return this.goals.reduce((sum, goal) => sum + goal.weight, 0);
  }

  getWeightedAverageRating(): string {
    const weightedSum = this.goals
      .filter(goal => goal.hrRating !== null)
      .reduce((sum, goal) => sum + (goal.hrRating! * goal.weight), 0);

    const totalWeight = this.goals
      .filter(goal => goal.hrRating !== null)
      .reduce((sum, goal) => sum + goal.weight, 0);

    if (totalWeight === 0) return 'N/A';
    return (weightedSum / totalWeight).toFixed(2);
  }

  async saveEvaluation() {
    if (!this.evaluationId) return;

    try {
      // Save Goals
      for (const goal of this.goals) {
        if (goal.hrRating !== null || goal.hrComments) {
          await this.evaluationService.rateGoal(this.evaluationId, goal.id, {
            rating: goal.hrRating || undefined,
            comments: goal.hrComments
          }).toPromise();
        }
      }

      // Save Competencies
      for (const comp of this.competencies) {
        if (comp.hrRating !== null || comp.hrComments) {
          await this.evaluationService.rateCompetency(this.evaluationId, comp.id, {
            rating: comp.hrRating || undefined,
            comments: comp.hrComments
          }).toPromise();
        }
      }

      // Save Values
      for (const val of this.values) {
        if (val.hrRating !== null || val.hrComments) {
          await this.evaluationService.rateValue(this.evaluationId, val.id, {
            rating: val.hrRating || undefined,
            comments: val.hrComments
          }).toPromise();
        }
      }

      // Submit
      await this.evaluationService.submitEvaluation(this.evaluationId).toPromise();

      alert('HR evaluation saved and submitted successfully!');
      this.loadEvaluationData(); // Refresh data
    } catch (err) {
      console.error('Error saving evaluation:', err);
      alert('Failed to save evaluation');
    }
  }

  // ============ SCORING CALCULATIONS ============

  // Calculate individual goal score: (Rating / 5) × Goal Weight
  // For HR view, use HR rating if available, otherwise employee rating
  getGoalScore(goal: Goal): number {
    const rating = goal.hrRating !== null ? goal.hrRating : goal.employeeRating;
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
    const rating = comp.hrRating !== null ? comp.hrRating : comp.employeeRating;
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
    const rating = val.hrRating !== null ? val.hrRating : val.employeeRating;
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

