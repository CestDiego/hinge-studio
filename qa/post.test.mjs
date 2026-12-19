import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {encodePost,readPost} from '../src/post.js';

const source=readFileSync(new URL('../public/thumbs/tide.jpg',import.meta.url));
const jpeg=buffer=>'data:image/jpeg;base64,'+buffer.toString('base64');
const title='Luz del Perú ✴', author='Día';
const link=bytes=>encodePost('tide',title,author,jpeg(bytes));

test('a saved post preserves UTF-8 and WebKit canvas JPEGs with an APP13 marker',()=>{
  const bytes=Buffer.concat([source.subarray(0,2),Buffer.from([255,237,0,4,0,0]),source.subarray(2)]);
  const post=link(bytes);
  assert.deepEqual(readPost(post,['tide'],2800000),{title,author,template:'tide',image:jpeg(bytes)});
});
test('invalid templates, size limits, markup, truncation and large dimensions fail closed',()=>{
  const post=link(source);
  assert.throws(()=>readPost(post,['other'],2800000));
  assert.throws(()=>readPost(post,['tide'],30));
  assert.throws(()=>encodePost('tide','<x>',author,jpeg(source)));
  assert.throws(()=>readPost(post.slice(0,-7),['tide'],2800000));
  const bytes=Buffer.from(source);
  const i=bytes.findIndex((b,i)=>b===255 && [192,194].includes(bytes[i+1]));
  assert(i>=0);bytes.writeUInt16BE(6000,i+5);
  assert.throws(()=>readPost(link(bytes),['tide'],2800000));
});
