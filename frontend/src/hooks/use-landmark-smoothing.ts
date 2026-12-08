'use client';
import { useMemo } from 'react';
import { LandmarkSmoother } from '@/utils/smoothing';
export function useLandmarkSmoothing() { return useMemo(() => new LandmarkSmoother(), []); }
