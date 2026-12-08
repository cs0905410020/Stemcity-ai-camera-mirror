import re
import uuid
import time
from collections import OrderedDict
from fastapi import HTTPException
from app.schemas.presentation import InterviewStart,InterviewAnswer

BANK={
 'General HR':[('Tell me about yourself and the role you want.',False),('Describe a time you solved a difficult problem.',True),('Why does this role interest you?',False)],
 'Technical':[('Explain a technical concept relevant to your role to a beginner.',False),('Describe a technical problem you solved and how you verified it.',True),('How would you investigate a slow or unreliable system?',False)],
 'Management':[('Describe a time you coordinated a team through a challenge.',True),('How do you prioritize competing requests?',False)],
 'Sales':[('How would you learn what a customer needs?',False),('Describe a time you handled an objection.',True)],
 'Teacher':[('How would you explain a challenging topic to different learners?',False),('Describe a lesson you adapted after feedback.',True)],
 'Student':[('Introduce a project you worked on.',False),('Describe a time you learned from a setback.',True)],
 'Leadership':[('Describe a time you helped a team make a difficult decision.',True),('How do you invite different perspectives?',False)],
 'Custom role':[('Explain why this role interests you.',False),('Describe a relevant challenge you handled.',True)]}


class InterviewService:
    def __init__(self):self.sessions=OrderedDict()
    def start(self,settings:InterviewStart):
        now=time.monotonic()
        for key,value in list(self.sessions.items()):
            if now-value['updated']>7200:self.sessions.pop(key)
        if len(self.sessions)>=100:raise HTTPException(429,detail='Interview limit reached')
        bank=BANK[settings.category];questions=[{'text':text,'star_relevant':star,'follow_up':False} for text,star in bank]
        extras=[('What would you do differently next time?',True),('What evidence supports your approach?',False),('What would your first steps in this role be?',False),('How would you explain your work to a new colleague?',False),('Describe a time you received useful feedback.',True),('What question would you ask the interviewer?',False),('Summarize the most relevant example you shared.',False)]
        questions+= [{'text':text,'star_relevant':star,'follow_up':False} for text,star in extras]
        if settings.role or settings.industry:
            questions[0]={**questions[0],'text':questions[0]['text']+f' Relate your answer to {settings.role or "your chosen role"}'+(f' in {settings.industry}.' if settings.industry else '.')}
        if settings.difficulty=='challenging':questions.insert(1,{'text':'Compare two possible approaches to a challenge in this role. What trade-offs and evidence would guide your decision?','star_relevant':False,'follow_up':False})
        key=str(uuid.uuid4());self.sessions[key]={'id':key,'settings':settings.model_dump(),'questions':questions[:settings.questions],'index':0,'answers':[],'status':'active','updated':now,'provider':'local question bank'}
        return self.view(key)
    def get(self,key):
        if key not in self.sessions:raise HTTPException(404,detail='Interview unavailable')
        return self.sessions[key]
    def view(self,key):
        value=self.get(key);index=value['index'];return {**value,'question':value['questions'][index] if index<len(value['questions']) else None,'limitation':'Keyword-based answer structure suggestions, not hiring, factual correctness or employability assessment.'}
    def answer(self,body:InterviewAnswer):
        value=self.get(body.session_id)
        if value['status']!='active' or body.question_index!=value['index'] or value['index']>=len(value['questions']):raise HTTPException(409,detail='Question no longer active')
        if any(a['index']==value['index'] for a in value['answers']):raise HTTPException(409,detail='Answer already submitted; select next question')
        question=value['questions'][value['index']];text=body.text.lower();words=re.findall(r"[\w\u0900-\u097f]+",text)
        markers={'Situation':r'when|during|situation|context|जब|परिस्थिति','Task':r'task|goal|responsib|needed|लक्ष्य|जिम्मेदारी','Action':r'\bi\b|implemented|created|organized|मैंने|किया','Result':r'result|outcome|improved|reduced|learned|परिणाम|सीखा'}
        detected=[label for label,pattern in markers.items() if re.search(pattern,text)] if question['star_relevant'] else []
        feedback={'method':'Local text structure heuristic; keywords are cues, not proof of STAR quality.','word_count':len(words),'star_relevant':question['star_relevant'],'star_cues':detected,'suggestions':['Skipped question; no content assessment.'] if body.skipped else [f'Consider a concrete {label.lower()} detail.' for label in markers if question['star_relevant'] and label not in detected] or ['Use a clear opening, one specific example or reason, and a brief conclusion.'],'sample_structure':'Situation → Task → Action → Result' if question['star_relevant'] else 'Main point → supporting reason/example → concise conclusion','relevance':None,'correctness':None}
        answer={'index':value['index'],'question':question['text'],'response_text':body.text,'response_duration':body.duration,'feedback':feedback,'skipped':body.skipped};value['answers'].append(answer);value['updated']=time.monotonic()
        # One relevant, deterministic follow-up; the user must advance explicitly.
        if not body.skipped and not question['follow_up'] and len(words)>5 and question['star_relevant'] and 'Result' not in detected and len(value['questions'])<11:
            value['questions'].insert(value['index']+1,{'text':'What was the outcome, and what did you learn from that example?','star_relevant':True,'follow_up':True})
        return {'answer':answer,'interview':self.view(body.session_id)}
    def next(self,key):
        value=self.get(key)
        if value['status']!='active':raise HTTPException(409,detail='Interview is complete')
        if not any(a['index']==value['index'] for a in value['answers']):raise HTTPException(409,detail='Submit or skip the current question first')
        value['index']+=1;value['updated']=time.monotonic()
        if value['index']>=len(value['questions']):value['status']='completed'
        return self.view(key)


interviews=InterviewService()
