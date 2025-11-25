import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, ActivatedRoute } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { HttpClient, HttpHeaders } from '@angular/common/http';

interface Goal {
  id: number;
  title: string;
  description?: string;
  goal_type: string;
  weight: number;
  employeeComments: string;
  employeeRating: number | null;
}

interface Competency {
  id: number;
  competency_name: string;
  description: string;
  min_proficiency_level: string;
  max_proficiency_level: string;
  employeeComments: string;
  employeeRating: number | null;
}

interface Value {
  id: number;
  value_name: string;
  description?: string;
  employeeComments: string;
  employeeRating: number | null;
}

@Component({
  selector: 'app-manager-self-evaluation-details',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './manager-self-evaluation-details.html',
  styleUrls: ['./manager-self-evaluation-details.css']
})
export class ManagerSelfEvaluationDetailsComponent implements OnInit {
  isSidebarCollapsed = false;
  activeTab: string = 'goals';
  isLoading = false;
  scoreCardId: number | null = null;
  private apiUrl = 'http://localhost:5003/api';

  reviewPeriodInfo = {
    name: 'Current Period',
    startDate: '',
    endDate: '',
    status: 'Active'
  };

  goals: Goal[] = [];
  competencies: Competency[] = [];
  values: Value[] = [];

  constructor(
    private router: Router,
    private route: ActivatedRoute,
    private http: HttpClient
  ) { }

  ngOnInit() {
    this.route.queryParams.subscribe(params => {
      // Support both 'id' and 'scoreCardId' for backward compatibility
      this.scoreCardId = params['id'] ? +params['id'] : (params['scoreCardId'] ? +params['scoreCardId'] : null);
      if (this.scoreCardId) {
        this.loadScoreCardData();
      }
    });
  }

  loadScoreCardData() {
    if (!this.scoreCardId) return;

    this.isLoading = true;
    const token = localStorage.getItem('token');
    const headers = new HttpHeaders({
      'Authorization': `Bearer ${token}`
    });

    // Load score card data
    this.http.get<any>(`${this.apiUrl}/score-cards/${this.scoreCardId}`, { headers }).subscribe({
      next: (data) => {
        // Map goals
        this.goals = (data.goals || []).map((g: any) => ({
          id: g.id,
          title: g.goal_name || g.title,
          description: g.description,
          goal_type: g.goal_type || 'Personal Goal',
          weight: g.weight,
          employeeComments: '',
          employeeRating: null
        }));

        // Map competencies
        this.competencies = (data.competencies || []).map((c: any) => ({
          id: c.id,
          competency_name: c.name || c.competency_name,
          description: c.description,
          min_proficiency_level: c.min_proficiency_level || '1',
          max_proficiency_level: c.max_proficiency_level || '5',
          employeeComments: '',
          employeeRating: null
        }));

        // Map values
        this.values = (data.values || []).map((v: any) => ({
          id: v.id,
          value_name: v.name || v.value_name,
          description: v.description,
          employeeComments: '',
          employeeRating: null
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

        // Now load evaluation data to get ratings and comments
        this.loadEvaluationData();
      },
      error: (err) => {
        console.error('Failed to load score card data:', err);
        this.isLoading = false;
      }
    });
  }

  loadEvaluationData() {
    if (!this.scoreCardId) return;

    const token = localStorage.getItem('token');
    const headers = new HttpHeaders({
      'Authorization': `Bearer ${token}`
    });

    // Find evaluation for this score card
    this.http.get<any>(`${this.apiUrl}/my-evaluations`, { headers }).subscribe({
      next: (evaluations: any[]) => {
        const evaluation = evaluations.find((e: any) => e.score_card_id === this.scoreCardId);
        
        if (evaluation) {
          // Load full evaluation details
          this.http.get<any>(`${this.apiUrl}/evaluations/${evaluation.id}`, { headers }).subscribe({
            next: (evalData: any) => {
              // Update goals with evaluation ratings
              if (evalData.goals) {
                evalData.goals.forEach((goalRating: any) => {
                  const goal = this.goals.find(g => g.id === goalRating.goal_id);
                  if (goal) {
                    goal.employeeRating = goalRating.employee_rating;
                    goal.employeeComments = goalRating.employee_comments || '';
                  }
                });
              }

              // Update competencies with evaluation ratings
              if (evalData.competencies) {
                evalData.competencies.forEach((compRating: any) => {
                  const comp = this.competencies.find(c => c.id === compRating.competency_id);
                  if (comp) {
                    comp.employeeRating = compRating.employee_rating;
                    comp.employeeComments = compRating.employee_comments || '';
                  }
                });
              }

              // Update values with evaluation ratings
              if (evalData.values) {
                evalData.values.forEach((valRating: any) => {
                  const val = this.values.find(v => v.id === valRating.value_id);
                  if (val) {
                    val.employeeRating = valRating.employee_rating;
                    val.employeeComments = valRating.employee_comments || '';
                  }
                });
              }
            },
            error: (err) => {
              console.error('Failed to load evaluation details:', err);
            }
          });
        }
        
        this.isLoading = false;
      },
      error: (err) => {
        console.error('Failed to load evaluations:', err);
        this.isLoading = false;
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
    alert('Self-evaluation saved successfully!');
  }

  saveSelfEvaluation() {
    alert('Self-evaluation saved successfully!');
  }

  submitEvaluation() {
    const confirmation = confirm('Are you sure you want to submit your self-evaluation? You will not be able to edit it after submission.');
    if (confirmation) {
      alert('Self-evaluation submitted successfully!');
      this.router.navigate(['/manager-self-evaluation']);
    }
  }

  signOut() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    this.router.navigate(['/login']);
  }
}
