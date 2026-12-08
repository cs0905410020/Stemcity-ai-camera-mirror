import {expect,it} from 'vitest';
import {createValidationReport,parseValidationReport,recordValidation,validationSummary,VALIDATION_CHECKS} from './webcam-validation';
it('never fabricates a passed hardware check and preserves user-recorded blocked results',()=>{
  const report=createValidationReport();expect(validationSummary(report).passed).toBe(0);expect(validationSummary(report).not_run).toBe(VALIDATION_CHECKS.length);
  const updated=recordValidation(report,'tracking','blocked','No camera exposed to browser');expect(validationSummary(updated).blocked).toBe(1);expect(updated.checks.tracking.recorded_at).toBeTruthy();expect(report.checks.tracking.status).toBe('not-run');
  expect(parseValidationReport(JSON.stringify(updated))).toEqual(updated);
});
it('rejects incomplete or malformed saved validation reports',()=>{
  expect(()=>parseValidationReport('{"version":1}')).toThrow();
  const report=createValidationReport();report.checks.capture.status='fake' as 'pass';expect(()=>parseValidationReport(JSON.stringify(report))).toThrow();
});
