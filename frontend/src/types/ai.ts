export type TryOnMode = 'live' | 'enhanced' | 'ai';
export type AIProvider = 'local' | 'remote' | 'fashn';
export type AICategory = 'shirt' | 't-shirt' | 'blazer' | 'jacket' | 'sweater' | 'hoodie' | 'kurta' | 'tops';
export interface AISettings {
    provider: AIProvider;
    local_only: boolean;
    remote_consent: boolean;
    quality: 'fast' | 'balanced' | 'high';
    seed: number;
    retention_seconds: number;
}
export interface ProviderStatus {
    id: string;
    model: string;
    remote: boolean;
    available: boolean;
    reason: string;
    runtime_verified?: boolean;
    destination?: string | null;
}
export interface HardwareReport {
    os: string;
    cpu_architecture: string;
    physical_cores: number;
    logical_cores: number;
    ram_total_mb: number;
    ram_available_mb: number;
    gpus: {
        manufacturer: string;
        name: string;
        vram_total_mb: number;
        vram_free_mb: number;
    }[];
    recommended_mode: string;
    cuda_runtime_available: boolean | null;
    precision_note: string;
    errors: string[];
}
export interface QualityReport {
    valid: boolean;
    width: number;
    height: number;
    brightness: number;
    edge_variance: number;
    warnings: string[];
    person_validation: string;
}
export interface UploadedGarment {
    id: string;
    name: string;
    category: AICategory;
    preview: string;
    temporary: boolean;
    warnings: string[];
    method: string;
    mask_confidence: number | null;
}
export type JobStatus = 'queued' | 'preparing' | 'loading_model' | 'processing' | 'finalizing' | 'completed' | 'failed' | 'cancelled' | 'expired';
export interface InferenceJob {
    id: string;
    status: JobStatus;
    provider: string;
    model: string;
    progress: number | null;
    created_at: string;
    started_at: string | null;
    completed_at: string | null;
    expires_at: string;
    processing_duration: number | null;
    timings: Record<string, number>;
    error: {
        code: string;
        message: string;
    } | null;
    label: string;
    configuration: {
        category: string;
        quality: string;
        seed: number;
        clothing_id?: number;
        garment_id?: string;
    };
}
export interface AIResult {
    job: InferenceJob;
    blob: Blob;
    url: string;
    original: Blob;
    originalUrl: string;
    preview: Blob | null;
    previewUrl: string | null;
    name: string;
    look: import('./snapshot').LookSnapshot['look'];
    selection: import('./outfits').LookSelection;
}
