export interface ConvertFile {
    fileName : string;
    targetFormat : string;
    status : 'Pending' | 'Success' | 'Failed'; // Use either 1 of those
    createdAt : string;
}
    