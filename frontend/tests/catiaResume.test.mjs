import {test} from 'node:test';
import assert from 'node:assert/strict';
import {resumeCatiaLesson,catiaLoginDestination} from '../src/utils/catiaResume.mjs';
test('opens first unfinished unlocked lesson',()=>{
 const lessons=Array.from({length:10},(_,i)=>({id:i+1,completed:i<3,is_unlocked:i<=3}));
 assert.equal(resumeCatiaLesson(lessons).id,4);
});
test('starts first lesson when no progress',()=>assert.equal(resumeCatiaLesson([{id:1,is_unlocked:true,completed:false}]).id,1));
test('completed course opens last unlocked lesson and empty catalog is safe',()=>{
 assert.equal(resumeCatiaLesson([{id:1,is_unlocked:true,completed:true},{id:2,is_unlocked:true,completed:true}]).id,2);
 assert.equal(resumeCatiaLesson([]),null);
});
test('only CATIA deep link is honored after login',()=>{
 assert.equal(catiaLoginDestination('/student/prerequisites/catia-basics'),'/student/prerequisites/catia-basics');
 for(const s of [undefined,'https://example.com','//example.com','/admin/students','/student/sessions'])assert.equal(catiaLoginDestination(s),'/student/courses');
});
