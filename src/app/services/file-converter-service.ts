import { Injectable } from '@angular/core';
import { config } from '../../config';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface UploadUrlResponse {
  uploadUrl: string;
  key: string;
}

@Injectable({ 
  providedIn: 'root',
}) 
export class FileConverterService {

  private apiUrl = `${config.apiUrl}/convert`;
  private uploadUrlApi = `${config.apiUrl}/upload-url`;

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

  requestUploadUrl(fileName: string, contentType: string): Observable<UploadUrlResponse> {
    return this.http.post<UploadUrlResponse>(this.uploadUrlApi, {
      fileName,
      contentType,
    });
  }

  async uploadFileToS3(uploadUrl: string, file: File): Promise<void> {
    const response = await fetch(uploadUrl, {
      method: 'PUT',
      headers: {
        'Content-Type': file.type || 'application/octet-stream',
      },
      body: file,
    });

    if (!response.ok) {
      throw new Error(`Upload to S3 failed with status ${response.status}.`);
    }
  }
}
