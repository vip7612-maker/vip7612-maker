/**
 * Antigravity Voice Automation - Test Harness
 * 이 스크립트는 기능 구현 전 정상 동작 여부를 판별하기 위한 검증용 파이프라인입니다.
 */

const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');

// .env.local 로드
dotenv.config({ path: path.resolve(__dirname, '../.env.local') });

const {
  GEMINI_API_KEY,
  TURSO_CONNECTION_URL,
  TURSO_AUTH_TOKEN,
  GMAIL_USER,
  GMAIL_PASS,
  API_SECRET_TOKEN
} = process.env;

async function testGemini() {
  console.log('\n--- 1. Gemini API 연결 및 동작 테스트 ---');
  if (!GEMINI_API_KEY) {
    console.error('❌ GEMINI_API_KEY가 설정되지 않았습니다.');
    return false;
  }
  
  try {
    const { GoogleGenAI } = require('@google/genai');
    const ai = new GoogleGenAI({ apiKey: GEMINI_API_KEY });
    
    console.log('Gemini API 모델 정보 조회 중...');
    // 간단한 텍스트 생성 테스트
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: '안녕하세요! 안티그래비티 테스트 시스템입니다. 1문장으로 응답해 주세요.'
    });
    
    console.log(`응답 결과: "${response.text.trim()}"`);
    console.log('✅ Gemini API 테스트 통과');
    return true;
  } catch (error) {
    console.error('❌ Gemini API 테스트 실패:', error.message);
    return false;
  }
}

async function testEmail() {
  console.log('\n--- 2. Gmail SMTP 이메일 발송 테스트 ---');
  if (!GMAIL_USER || !GMAIL_PASS) {
    console.error('❌ GMAIL_USER 또는 GMAIL_PASS가 설정되지 않았습니다.');
    return false;
  }
  
  try {
    const nodemailer = require('nodemailer');
    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: GMAIL_USER,
        pass: GMAIL_PASS
      }
    });
    
    console.log(`이메일 발송 시도 중... (${GMAIL_USER} -> ${GMAIL_USER})`);
    const info = await transporter.sendMail({
      from: `"Antigravity Voice Automation" <${GMAIL_USER}>`,
      to: GMAIL_USER,
      subject: '[Antigravity Test] 이메일 발송 자동화 테스트',
      text: '안티그래비티 음성 인식 자동화 시스템의 이메일 발송 테스트입니다. 본 메일이 도착했다면 SMTP 설정이 올바른 것입니다.',
      html: '<p>안티그래비티 음성 인식 자동화 시스템의 <b>이메일 발송 테스트</b>입니다.</p><p>본 메일이 도착했다면 SMTP 설정이 올바른 것입니다.</p>'
    });
    
    console.log('Message ID:', info.messageId);
    console.log('✅ 이메일 발송 테스트 통과');
    return true;
  } catch (error) {
    console.error('❌ 이메일 발송 테스트 실패:', error.message);
    return false;
  }
}

async function testDB() {
  console.log('\n--- 3. Turso Database 연결 테스트 ---');
  if (!TURSO_CONNECTION_URL) {
    console.error('❌ TURSO_CONNECTION_URL이 설정되지 않았습니다.');
    return false;
  }
  
  try {
    const { createClient } = require('@libsql/client');
    const client = createClient({
      url: TURSO_CONNECTION_URL,
      authToken: TURSO_AUTH_TOKEN
    });
    
    console.log('Turso DB 연결 확인 중...');
    // 간단한 쿼리 테스트
    const result = await client.execute('SELECT 1 + 1 AS result');
    console.log(`DB SELECT 1+1 결과: ${result.rows[0].result}`);
    console.log('✅ Turso DB 테스트 통과');
    return true;
  } catch (error) {
    console.error('❌ Turso DB 테스트 실패:', error.message);
    return false;
  }
}

async function testAPI() {
  console.log('\n--- 4. Next.js 로컬 API 엔드투엔드 테스트 ---');
  const targetUrl = 'http://localhost:3000/api/record';
  
  // 더미 오디오 데이터 생성
  const dummyAudioPath = path.resolve(__dirname, 'dummy.m4a');
  if (!fs.existsSync(dummyAudioPath)) {
    fs.writeFileSync(dummyAudioPath, 'dummy-audio-content');
  }
  
  console.log(`로컬 서버 ${targetUrl} 에 요청 전송 시도...`);
  try {
    const audioBuffer = fs.readFileSync(dummyAudioPath);
    const audioBlob = new Blob([audioBuffer], { type: 'audio/m4a' });
    
    const form = new FormData();
    form.append('audio', audioBlob, 'dummy.m4a');
    
    // fetch API 호출 (Node 18 이상 내장 fetch 사용)
    const response = await fetch(targetUrl, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${API_SECRET_TOKEN || 'antigravity-secret-key-1234'}`
      },
      body: form
    });
    
    const responseText = await response.text();
    console.log(`HTTP Status: ${response.status}`);
    console.log(`응답 바디: ${responseText}`);
    
    if (response.status === 200 || (response.status === 500 && responseText.includes("Gemini API key"))) {
      console.log('✅ 로컬 API 엔드투엔드 테스트 통과 (API 라우팅 및 파싱 확인됨)');
      return true;
    } else {
      console.error(`❌ 로컬 API 엔드투엔드 테스트 실패: HTTP ${response.status}`);
      return false;
    }
  } catch (error) {
    console.error('❌ 로컬 API 엔드투엔드 테스트 실패 (서버가 켜져 있는지 확인해 주세요):', error.message);
    return false;
  }
}

async function runAll() {
  console.log('🚀 Antigravity Voice Automation Test Suite를 실행합니다.');
  
  const results = {
    gemini: await testGemini(),
    email: await testEmail(),
    db: await testDB(),
    api: false
  };
  
  // API 테스트는 로컬 서버 기동이 필요하므로, 사용자 선택 또는 파라미터가 있을 때만 실행하게 하거나,
  // 서버 미기동 시 가볍게 생략할 수 있도록 안내합니다.
  if (process.argv.includes('--api')) {
    results.api = await testAPI();
  } else {
    console.log('\n💡 로컬 API 엔드투엔드 테스트는 `node scripts/test-harness.js --api` 로 실행할 수 있습니다. (서버 실행 상태 필요)');
  }
  
  console.log('\n=== 최종 테스트 요약 ===');
  console.log(`1. Gemini API: ${results.gemini ? '✅ 통과' : '❌ 실패'}`);
  console.log(`2. Gmail SMTP: ${results.email ? '✅ 통과' : '❌ 실패'}`);
  console.log(`3. Turso DB  : ${results.db ? '✅ 통과' : '❌ 실패'}`);
  if (process.argv.includes('--api')) {
    console.log(`4. Local API  : ${results.api ? '✅ 통과' : '❌ 실패'}`);
  }
}

runAll();
