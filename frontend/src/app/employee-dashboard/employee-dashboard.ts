import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { PermissionService } from '../../services/permission.service';

@Component({
  selector: 'app-employee-dashboard',
  imports: [CommonModule],
  templateUrl: './employee-dashboard.html',
  styleUrl: './employee-dashboard.css',
})
export class EmployeeDashboard implements OnInit {
  isSidebarCollapsed = false;
  employeeName = '';
  private apiUrl = 'http://localhost:5003/api';

  constructor(
    private router: Router,
    public permissionService: PermissionService,
    private http: HttpClient
  ) {}

  ngOnInit() {
    this.loadEmployeeName();
  }

  loadEmployeeName() {
    const token = localStorage.getItem('token');
    if (!token) {
      this.employeeName = 'Employee';
      return;
    }

    const headers = new HttpHeaders({
      'Authorization': `Bearer ${token}`
    });

    this.http.get(`${this.apiUrl}/current-user`, { headers }).subscribe({
      next: (user: any) => {
        if (user.employee && user.employee.full_name) {
          this.employeeName = user.employee.full_name;
        } else if (user.username) {
          this.employeeName = user.username;
        } else if (user.email) {
          this.employeeName = user.email.split('@')[0];
        } else {
          this.employeeName = 'Employee';
        }
      },
      error: (err) => {
        console.error('Failed to load user data:', err);
        this.employeeName = 'Employee';
      }
    });
  }

  toggleSidebar() {
    this.isSidebarCollapsed = !this.isSidebarCollapsed;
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

  signOut() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    this.router.navigate(['/login']);
  }
}
