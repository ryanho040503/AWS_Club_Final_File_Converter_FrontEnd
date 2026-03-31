import { Injectable } from '@angular/core';
import { config } from '../../config';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({ 
  providedIn: 'root',
}) 
export class FileConverterService {

  private apiUrl = `${config.apiUrl}/convert`;

  constructor(private http: HttpClient){}

  convertFile(fileName: string, fileContents: string, outputFormat: string): Observable<Blob> {
    return this.http.post(this.apiUrl, {
      fileName,
      fileContents,
      outputFormat,
    }, {
      responseType: 'blob'
    });
  }
}
