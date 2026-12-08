from app.schemas.presentation import PracticeSettings,SessionEnd

LIMITATIONS=['Camera-facing gaze is an approximate camera/iris estimate, not interpersonal eye contact.','Image-space posture and model-depth proxies are not medical assessments.','Audio levels are relative dBFS, not calibrated sound-pressure levels.','Speech recognition does not establish pronunciation, clarity or grammar.','Missing/low-coverage measurements are unavailable and are excluded from scoring.','This report measures selected practice targets; it must not be used to infer personality or hiring outcomes.']


class PracticeScoreService:
    def calculate(self,settings:PracticeSettings,data:SessionEnd)->dict:
        categories=[];weighted=weight=0
        for goal in settings.goals:
            if not goal.enabled:continue
            metric=data.metrics.get(goal.metric);coverage=min(1,metric.valid_seconds/max(data.actual_duration,.001)) if metric else 0
            eligible=bool(metric and metric.value is not None and metric.samples>=3 and metric.valid_seconds>=5 and coverage>=.5)
            if goal.metric in ['wpm','filler_per100']:
                eligible=eligible and bool(data.transcript_reviewed or metric.confidence is not None and metric.confidence>=.6) and bool(data.metrics.get('words') and (data.metrics['words'].value or 0)>=20)
            if goal.metric=='content_structure':eligible=eligible and data.transcript_reviewed
            if metric and metric.confidence is not None and metric.confidence<.5:eligible=False
            score=None
            if eligible:
                value=metric.value;distance=max(goal.minimum-value,0,value-goal.maximum)
                score=round(max(0,100-distance/max(goal.maximum-goal.minimum,goal.maximum*.25,1)*100),1)
                weighted+=score*goal.weight;weight+=goal.weight
            categories.append({'metric':goal.metric,'score':score,'actual':metric.value if metric else None,'target':[goal.minimum,goal.maximum],'coverage':round(coverage,3),'confidence':metric.confidence if metric else None,'weight':goal.weight,'status':'available' if eligible else 'Insufficient data'})
        for category in categories:category['effective_weight']=round(category['weight']/weight,3) if weight and category['score'] is not None else 0
        return {'enabled':settings.scoring,'overall':round(weighted/weight,1) if settings.scoring and weight else None,'categories':categories if settings.scoring else [],'explanation':'Practice targets only. Full credit inside the configured range, linear reduction outside it. Available category weights are normalized; at least 5 valid seconds, 3 samples and 50% active-session coverage are required. Speech goals additionally require 20 words and a reviewed transcript or supplied recognition confidence ≥0.6. Scoring can be disabled.'}


class ReportGenerationService:
    def generate(self,session:dict,data:SessionEnd)->dict:
        settings=PracticeSettings.model_validate(session['settings']);strengths=[];improvements=[]
        for goal in settings.goals:
            metric=data.metrics.get(goal.metric)
            if not goal.enabled or not metric or metric.value is None or metric.valid_seconds<5 or metric.samples<3 or metric.valid_seconds/max(data.actual_duration,.001)<.5:continue
            if metric.confidence is not None and metric.confidence<.5:continue
            if goal.metric in ['wpm','filler_per100'] and (not (data.transcript_reviewed or metric.confidence is not None and metric.confidence>=.6) or not data.metrics.get('words') or (data.metrics['words'].value or 0)<20):continue
            if goal.minimum<=metric.value<=goal.maximum:strengths.append(f'{goal.metric}: {metric.value:.1f} was within your selected {goal.minimum:g}–{goal.maximum:g} target.')
            else:improvements.append(f'{goal.metric}: measured {metric.value:.1f}; practice toward your selected {goal.minimum:g}–{goal.maximum:g} target if comfortable.')
        if not strengths:strengths=['No sufficiently covered selected target was confirmed; this is not a negative assessment.']
        if not improvements:improvements=['Choose one comfortable goal and collect more valid data if measurements are unavailable.']
        metrics={key:value.model_dump() for key,value in data.metrics.items()}
        valid=(data.metrics['tracking_seconds'].value or 0) if 'tracking_seconds' in data.metrics else max([m.valid_seconds for k,m in data.metrics.items() if k in ['gaze_percent','shoulder_aligned_percent']] or [0])
        questions=[{**q,'response_text':q.get('response_text') if settings.transcripts else None} for q in session.get('questions',[])]
        return {'id':session['id'],'brand':'STEMCity AI Mirror','session_type':settings.category,'exercise':settings.exercise,'topic':settings.topic,'started_at':session['started_at'],'completed_at':session['completed_at'],'actual_duration':data.actual_duration,'target_duration':settings.duration,'speaking_duration':metrics.get('speaking_seconds',{}).get('value'),'valid_tracking_duration':valid,'settings':settings.model_dump(),'goals':[g.model_dump() for g in settings.goals],'metrics':metrics,'measurement_coverage':{k:round(min(1,v.valid_seconds/max(data.actual_duration,.001)),3) for k,v in data.metrics.items()},'gaze_directions_seconds':data.directions,'trends':data.trends,'content':{'available':False,'reason':'General topic relevance/clarity scoring needs a sufficiently reliable transcript and appropriate content provider. Interview answers have separate, labeled local structure checks.'},'questions':questions,'strengths':strengths,'improvements':improvements[:3],'recommended_practice':{'exercise':'Custom duration' if not improvements else 'Camera-facing gaze' if any('gaze' in x for x in improvements) else 'Public speaking','duration':120,'focus':improvements[:2]},'score':PracticeScoreService().calculate(settings,data),'limitations':LIMITATIONS,'transcript':data.transcript if settings.transcripts else None,'persisted':False}
