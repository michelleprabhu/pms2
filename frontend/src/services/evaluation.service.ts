import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({
    providedIn: 'root'
})
export class EvaluationService {
    private apiUrl = 'http://localhost:5003/api';

    constructor(private http: HttpClient) { }

    private getHeaders(): HttpHeaders {
        const token = localStorage.getItem('token');
        return new HttpHeaders({
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
        });
    }

    initializeEvaluation(scoreCardId: number): Observable<any> {
        return this.http.post(
            `${this.apiUrl}/score-cards/${scoreCardId}/initialize-evaluation`,
            {},
            { headers: this.getHeaders() }
        );
    }

    getEvaluation(evaluationId: number): Observable<any> {
        return this.http.get(
            `${this.apiUrl}/evaluations/${evaluationId}`,
            { headers: this.getHeaders() }
        );
    }

    rateGoal(evaluationId: number, goalId: number, data: { rating?: number, comments?: string }): Observable<any> {
        return this.http.post(
            `${this.apiUrl}/evaluations/${evaluationId}/goals/${goalId}/rate`,
            data,
            { headers: this.getHeaders() }
        );
    }

    rateCompetency(evaluationId: number, compId: number, data: { rating?: number, comments?: string }): Observable<any> {
        return this.http.post(
            `${this.apiUrl}/evaluations/${evaluationId}/competencies/${compId}/rate`,
            data,
            { headers: this.getHeaders() }
        );
    }

    rateValue(evaluationId: number, valId: number, data: { rating?: number, comments?: string }): Observable<any> {
        return this.http.post(
            `${this.apiUrl}/evaluations/${evaluationId}/values/${valId}/rate`,
            data,
            { headers: this.getHeaders() }
        );
    }

    submitEvaluation(evaluationId: number): Observable<any> {
        return this.http.post(
            `${this.apiUrl}/evaluations/${evaluationId}/submit`,
            {},
            { headers: this.getHeaders() }
        );
    }

    getMyEvaluations(): Observable<any> {
        return this.http.get(
            `${this.apiUrl}/my-evaluations`,
            { headers: this.getHeaders() }
        );
    }

    getManagerEvaluations(): Observable<any> {
        return this.http.get(
            `${this.apiUrl}/manager/evaluations`,
            { headers: this.getHeaders() }
        );
    }

    getAllEvaluations(periodId?: number): Observable<any> {
        const params = periodId ? `?period_id=${periodId}` : '';
        return this.http.get(
            `${this.apiUrl}/evaluations${params}`,
            { headers: this.getHeaders() }
        );
    }
}
