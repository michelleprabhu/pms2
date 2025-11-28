import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, ActivatedRoute } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { ReviewPeriodCheckModalComponent } from '../../components/review-period-check-modal/review-period-check-modal';

interface Goal {
  id: number;
  ratingId?: number; // Goal rating ID for saving
  title: string;
  description?: string;
  goal_type: string;
  weight: number;
  employeeComments: string;
  employeeRating: number | null;
}

interface Competency {
  id: number;
  ratingId?: number; // Competency rating ID for saving
  competency_name: string;
  description: string;
  min_proficiency_level: string;
  max_proficiency_level: string;
  employeeComments: string;
  employeeRating: number | null;
}

interface Value {
  id: number;
  ratingId?: number; // Value rating ID for saving
  value_name: string;
  description?: string;
  employeeComments: string;
  employeeRating: number | null;
}

@Component({
  selector: 'app-manager-self-evaluation-details',
  standalone: true,
  imports: [CommonModule, FormsModule, ReviewPeriodCheckModalComponent],
  templateUrl: './manager-self-evaluation-details.html',
  styleUrls: ['./manager-self-evaluation-details.css']
})
export class ManagerSelfEvaluationDetailsComponent implements OnInit {
  isSidebarCollapsed = false;
  activeTab: string = 'goals';
  isLoading = false;
  scoreCardId: number | null = null;
  evaluationId: number | null = null;
  userName = '';
  private apiUrl = 'http://localhost:5003/api';

  // Score card weightages from backend
  goalsWeightage: number = 0;
  competenciesWeightage: number = 0;
  valuesWeightage: number = 0;

  reviewPeriodInfo = {
    name: 'Current Period',
    startDate: '',
    endDate: '',
    status: 'Active'
  };

  goals: Goal[] = [];
  competencies: Competency[] = [];
  values: Value[] = [];

  // Review period check modal
  showReviewPeriodModal: boolean = false;
  reviewPeriodData: { name: string; endDate: string } | null = null;

  constructor(
    private router: Router,
    private route: ActivatedRoute,
    private http: HttpClient
  ) { }

  ngOnInit() {
    this.loadUserName();
    this.route.queryParams.subscribe(params => {
      // Support both 'id' and 'scoreCardId' for backward compatibility
      this.scoreCardId = params['id'] ? +params['id'] : (params['scoreCardId'] ? +params['scoreCardId'] : null);
      if (this.scoreCardId) {
        this.initializeEvaluation();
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

  initializeEvaluation() {
    if (!this.scoreCardId) {
      console.error('No score card ID provided');
      return;
    }

    this.isLoading = true;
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

    console.log('Initializing evaluation for score card ID:', this.scoreCardId);

    // First, fetch score card to get review period data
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
    // Initialize evaluation (creates evaluation record if it doesn't exist)
    this.http.post<any>(`${this.apiUrl}/score-cards/${this.scoreCardId}/initialize-evaluation`, {}, { headers }).subscribe({
      next: (response: any) => {
        console.log('Evaluation initialized:', response);
        this.evaluationId = response.id;
        this.loadEvaluationData();
      },
      error: (err) => {
        console.error('Failed to initialize evaluation:', err);
        this.isLoading = false;
        alert('Error: Unable to initialize evaluation. Please try again.');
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
    if (!this.evaluationId) {
      console.error('No evaluation ID available');
      this.isLoading = false;
      return;
    }

    const token = localStorage.getItem('token');
    const headers = new HttpHeaders({
      'Authorization': `Bearer ${token}`
    });

    console.log('Loading evaluation data for ID:', this.evaluationId);

    // Load evaluation data (includes goals, competencies, values with ratings)
    this.http.get<any>(`${this.apiUrl}/evaluations/${this.evaluationId}`, { headers }).subscribe({
      next: (data) => {
        console.log('Evaluation data loaded:', data);
        
        // Extract weightages from score card
        if (data.score_card) {
          this.goalsWeightage = data.score_card.goals_weightage || 0;
          this.competenciesWeightage = data.score_card.competencies_weightage || 0;
          this.valuesWeightage = data.score_card.values_weightage || 0;
        }

        // Map goals from evaluation ratings
        this.goals = (data.goals || []).map((g: any) => ({
          id: g.goal_id,
          ratingId: g.id, // This is the goal_rating id for saving
          title: g.goal_name,
          description: g.description || '',
          goal_type: 'Goal',
          weight: g.weight,
          employeeComments: g.employee_comments || '',
          employeeRating: g.employee_rating
        }));

        // Map competencies from evaluation ratings
        this.competencies = (data.competencies || []).map((c: any) => ({
          id: c.competency_id,
          ratingId: c.id, // This is the competency_rating id for saving
          competency_name: c.competency_name,
          description: c.description || '',
          min_proficiency_level: '1',
          max_proficiency_level: '5',
          employeeComments: c.employee_comments || '',
          employeeRating: c.employee_rating
        }));

        // Map values from evaluation ratings
        this.values = (data.values || []).map((v: any) => ({
          id: v.value_id,
          ratingId: v.id, // This is the value_rating id for saving
          value_name: v.value_name,
          description: v.description || '',
          employeeComments: v.employee_comments || '',
          employeeRating: v.employee_rating
        }));

        // Set review period info if available
        if (data.review_period) {
          this.reviewPeriodInfo = {
            name: data.review_period.period_name || 'Current Period',
            startDate: this.formatDate(data.review_period.start_date),
            endDate: this.formatDate(data.review_period.end_date),
            status: data.review_period.status || 'Active'
          };
        }

        console.log('Mapped data - Goals:', this.goals.length, 'Competencies:', this.competencies.length, 'Values:', this.values.length);
        this.isLoading = false;
      },
      error: (err) => {
        console.error('Failed to load evaluation data:', err);
        this.isLoading = false;
        alert('Error: Unable to load evaluation data. Please try again.');
      }
    });
  }

  formatDate(dateString: string): string {
    if (!dateString) return '';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
  }

  toggleSidebar() {
    this.isSidebarCollapsed = !this.isSidebarCollapsed;
  }

  setActiveTab(tab: string) {
    this.activeTab = tab;
  }

  getGoalsByType(type: string): Goal[] {
    return this.goals.filter(g => g.goal_type === type);
  }

  getWeightedAverageRating(): string {
    const ratedGoals = this.goals.filter(g => g.employeeRating !== null);
    if (ratedGoals.length === 0) return 'N/A';

    const totalWeight = ratedGoals.reduce((sum, g) => sum + g.weight, 0);
    const weightedSum = ratedGoals.reduce((sum, g) => sum + (g.employeeRating! * g.weight), 0);

    return (weightedSum / totalWeight).toFixed(2);
  }

  calculateAverageRating(items: any[]): string {
    const ratedItems = items.filter(item => item.employeeRating !== null);
    if (ratedItems.length === 0) return 'N/A';

    const sum = ratedItems.reduce((total, item) => total + item.employeeRating!, 0);
    return (sum / ratedItems.length).toFixed(2);
  }

  navigateToDashboard() {
    this.router.navigate(['/manager-dashboard']);
  }

  navigateToScoreCards() {
    this.router.navigate(['/manager-score-cards']);
  }

  navigateToMyScoreCard() {
    this.router.navigate(['/manager-score-cards']);
  }

  navigateToRatings() {
    this.router.navigate(['/manager-self-evaluation']);
  }

  navigateToEvaluation() {
    this.router.navigate(['/manager-evaluation-periods']);
  }

  navigateToSelfEvaluation() {
    this.router.navigate(['/manager-self-evaluation']);
  }

  saveEvaluation() {
    this.saveAllRatings();
  }

  saveSelfEvaluation() {
    this.saveAllRatings();
  }

  saveAllRatings() {
    if (!this.evaluationId) {
      alert('Error: No evaluation found');
      return;
    }

    const token = localStorage.getItem('token');
    const headers = new HttpHeaders({
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    });

    let saveCount = 0;
    let errorCount = 0;

    // Save goal ratings
    this.goals.forEach((goal) => {
      if (goal.ratingId && (goal.employeeRating !== null || goal.employeeComments)) {
        const data = {
          rating: goal.employeeRating,
          comments: goal.employeeComments
        };
        this.http.post(`${this.apiUrl}/evaluations/${this.evaluationId}/goals/${goal.id}/rate`, data, { headers }).subscribe({
          next: () => saveCount++,
          error: (err) => {
            console.error('Failed to save goal rating:', err);
            errorCount++;
          }
        });
      }
    });

    // Save competency ratings
    this.competencies.forEach((comp) => {
      if (comp.ratingId && (comp.employeeRating !== null || comp.employeeComments)) {
        const data = {
          rating: comp.employeeRating,
          comments: comp.employeeComments
        };
        this.http.post(`${this.apiUrl}/evaluations/${this.evaluationId}/competencies/${comp.id}/rate`, data, { headers }).subscribe({
          next: () => saveCount++,
          error: (err) => {
            console.error('Failed to save competency rating:', err);
            errorCount++;
          }
        });
      }
    });

    // Save value ratings
    this.values.forEach((val) => {
      if (val.ratingId && (val.employeeRating !== null || val.employeeComments)) {
        const data = {
          rating: val.employeeRating,
          comments: val.employeeComments
        };
        this.http.post(`${this.apiUrl}/evaluations/${this.evaluationId}/values/${val.id}/rate`, data, { headers }).subscribe({
          next: () => saveCount++,
          error: (err) => {
            console.error('Failed to save value rating:', err);
            errorCount++;
          }
        });
      }
    });

    // Show result after a short delay
    setTimeout(() => {
      if (errorCount > 0) {
        alert(`Saved ${saveCount} ratings, but ${errorCount} failed. Please try again.`);
      } else {
        alert('Self-evaluation saved successfully!');
      }
    }, 1000);
  }

  submitEvaluation() {
    if (!this.evaluationId) {
      alert('Error: No evaluation found');
      return;
    }

    const confirmation = confirm('Are you sure you want to submit your self-evaluation? You will not be able to edit it after submission.');
    if (!confirmation) return;

    const token = localStorage.getItem('token');
    const headers = new HttpHeaders({
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    });

    this.http.post(`${this.apiUrl}/evaluations/${this.evaluationId}/submit`, {}, { headers }).subscribe({
      next: (response: any) => {
        alert('Self-evaluation submitted successfully! Your manager will now review it.');
        this.router.navigate(['/manager-self-evaluation']);
      },
      error: (err) => {
        console.error('Failed to submit evaluation:', err);
        alert('Error: ' + (err.error?.error || 'Failed to submit evaluation. Please try again.'));
      }
    });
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
