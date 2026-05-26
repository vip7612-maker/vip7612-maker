import { NextRequest, NextResponse } from "next/server";
import { GoogleGenAI, Type } from "@google/genai";
import nodemailer from "nodemailer";
import { db } from "@/db";
import { voiceRecords } from "@/db/schema";
import { eq } from "drizzle-orm";

export const maxDuration = 60; // Vercel Serverless Function 타임아웃 방지용 (최대 60초)

export async function POST(req: NextRequest) {
  console.log("[API] 녹음 데이터 수신 시작");
  
  // 1. Bearer Token 보안 검증
  const authHeader = req.headers.get("authorization");
  const secretToken = process.env.API_SECRET_TOKEN || "antigravity-secret-key-1234";
  
  if (!authHeader || !authHeader.startsWith("Bearer ") || authHeader.split(" ")[1] !== secretToken) {
    console.error("[API] 인증 실패: 유효하지 않은 토큰");
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    // 2. Form Data 파싱
    const formData = await req.formData();
    const audioFile = formData.get("audio") as File | null;
    const textData = formData.get("text") as string | null;

    let transcript = "";
    let summary = "";
    let emailBody = "";

    // 3. Gemini API 초기화
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      console.error("[API] GEMINI_API_KEY 누락");
      return NextResponse.json({ error: "Gemini API key is not configured" }, { status: 500 });
    }
    const ai = new GoogleGenAI({ apiKey });

    // 4. 데이터 처리 분기 (오디오 파일 vs 텍스트)
    if (audioFile) {
      console.log(`[API] 오디오 파일 감지: ${audioFile.name} (${audioFile.size} bytes), MimeType: ${audioFile.type}`);
      
      const arrayBuffer = await audioFile.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);
      const base64Data = buffer.toString("base64");
      
      // MimeType 보정 (iOS m4a 대응)
      const mimeType = audioFile.type || "audio/m4a";

      console.log("[API] Gemini API 호출하여 오디오 처리 중...");
      
      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: [
          {
            inlineData: {
              data: base64Data,
              mimeType: mimeType
            }
          },
          `전달된 음성 녹음 오디오를 듣고 아래 정보를 제공해줘:
           1. 음성 내용을 정확하게 텍스트로 받아쓰기(transcript)
           2. 음성의 핵심 주제와 요약(summary)
           3. 사용자에게 보낼 정돈된 이메일 본문(emailBody). 이메일 본문에는 인사말, 요약, 그리고 주요 실행 항목(Action Items)을 예쁘게 정돈된 HTML 형식으로 포함해줘.`
        ],
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              transcript: { type: Type.STRING, description: "정확한 음성 받아쓰기 결과" },
              summary: { type: Type.STRING, description: "음성 요약 및 핵심 주제" },
              emailBody: { type: Type.STRING, description: "사용자 이메일 발송용 정돈된 HTML 마크업 본문" }
            },
            required: ["transcript", "summary", "emailBody"]
          }
        }
      });

      const responseText = response.text;
      if (!responseText) {
        throw new Error("Gemini API가 빈 응답을 반환했습니다.");
      }

      const result = JSON.parse(responseText);
      transcript = result.transcript;
      summary = result.summary;
      emailBody = result.emailBody;

    } else if (textData) {
      console.log(`[API] 텍스트 데이터 감지: ${textData.substring(0, 50)}...`);
      transcript = textData;

      console.log("[API] Gemini API 호출하여 텍스트 처리 중...");
      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: `전달된 텍스트 내용을 요약하고 이메일 본문으로 정돈해줘: "${textData}"`,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: { type: Type.STRING, description: "핵심 요약" },
              emailBody: { type: Type.STRING, description: "사용자 이메일 발송용 정돈된 HTML 마크업 본문" }
            },
            required: ["summary", "emailBody"]
          }
        }
      });

      const responseText = response.text;
      if (!responseText) {
        throw new Error("Gemini API가 빈 응답을 반환했습니다.");
      }

      const result = JSON.parse(responseText);
      summary = result.summary;
      emailBody = result.emailBody;
    } else {
      console.error("[API] 수신된 오디오나 텍스트 데이터가 없음");
      return NextResponse.json({ error: "Missing audio or text in request" }, { status: 400 });
    }

    console.log("[API] 분석 완료. DB 기록 작성 및 이메일 발송 준비");

    // 5. DB에 초기 레코드 생성 (pending 상태)
    const [insertedRecord] = await db.insert(voiceRecords).values({
      transcript,
      summary,
      emailStatus: "pending",
      createdAt: new Date()
    }).returning();

    // 6. 이메일 발송 시도 (Gmail SMTP)
    const gmailUser = process.env.GMAIL_USER || "vip7612@gmail.com";
    const gmailPass = process.env.GMAIL_PASS;

    if (!gmailPass) {
      console.warn("[API] GMAIL_PASS 설정 누락으로 이메일 발송 생략 (DB에는 저장됨)");
      
      // DB 상태 업데이트 (실패 처리)
      await db.update(voiceRecords)
        .set({ emailStatus: "failed", emailError: "Gmail credentials not configured" })
        .where(eq(voiceRecords.id, insertedRecord.id));

      return NextResponse.json({
        success: true,
        message: "Recorded to DB, but email sending skipped due to missing GMAIL_PASS",
        data: { id: insertedRecord.id, transcript, summary }
      });
    }

    try {
      const transporter = nodemailer.createTransport({
        service: "gmail",
        auth: {
          user: gmailUser,
          pass: gmailPass
        }
      });

      // 예쁜 HTML 메일 템플릿 구성
      const mailHtml = `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 12px; background-color: #ffffff; color: #1a202c;">
          <div style="text-align: center; border-bottom: 2px solid #edf2f7; padding-bottom: 20px; margin-bottom: 20px;">
            <h2 style="color: #4a5568; margin: 0; font-size: 20px;">Antigravity Voice Automation</h2>
            <p style="color: #a0aec0; margin: 5px 0 0 0; font-size: 13px;">음성 메모가 성공적으로 분석되었습니다.</p>
          </div>
          
          <div style="margin-bottom: 25px;">
            <h3 style="color: #2b6cb0; font-size: 15px; margin-top: 0; border-left: 3px solid #3182ce; padding-left: 10px;">📋 핵심 요약</h3>
            <div style="background-color: #f7fafc; padding: 15px; border-radius: 8px; font-size: 14px; line-height: 1.6; color: #2d3748; white-space: pre-line;">
              ${summary}
            </div>
          </div>

          <div style="margin-bottom: 25px;">
            <h3 style="color: #2b6cb0; font-size: 15px; margin-top: 0; border-left: 3px solid #3182ce; padding-left: 10px;">✉️ 이메일 본문 / 추천 실행 항목</h3>
            <div style="background-color: #ebf8ff; padding: 15px; border-radius: 8px; font-size: 14px; line-height: 1.6; color: #2b6cb0;">
              ${emailBody}
            </div>
          </div>

          <div style="margin-bottom: 25px;">
            <h3 style="color: #4a5568; font-size: 14px; margin-top: 0;">🎙️ 원본 받아쓰기 (STT)</h3>
            <div style="font-size: 13px; line-height: 1.6; color: #718096; max-height: 150px; overflow-y: auto; padding: 10px; border: 1px dashed #e2e8f0; border-radius: 6px; background-color: #fafafa; white-space: pre-line;">
              ${transcript}
            </div>
          </div>
          
          <div style="border-top: 1px solid #edf2f7; padding-top: 15px; text-align: center; font-size: 11px; color: #a0aec0;">
            본 메일은 안티그래비티 음성 녹음 단축어 서비스를 통해 자동으로 생성 및 전송되었습니다.<br/>
            수신인: ${gmailUser} | 생성시각: ${new Date().toLocaleString("ko-KR")}
          </div>
        </div>
      `;

      console.log(`[API] 이메일 발송 중... 수신처: ${gmailUser}`);
      await transporter.sendMail({
        from: `"Antigravity Assistant" <${gmailUser}>`,
        to: gmailUser,
        subject: `[Antigravity Voice] 음성 분석 리포트: ${summary.split("\n")[0].substring(0, 30)}...`,
        html: mailHtml
      });

      console.log("[API] 이메일 발송 성공");
      
      // DB 상태 업데이트 (sent)
      await db.update(voiceRecords)
        .set({ emailStatus: "sent" })
        .where(eq(voiceRecords.id, insertedRecord.id));

      return NextResponse.json({
        success: true,
        data: {
          id: insertedRecord.id,
          transcript,
          summary,
          emailStatus: "sent"
        }
      });

    } catch (emailErr: any) {
      console.error("[API] 이메일 발송 실패:", emailErr.message);
      
      // DB 상태 업데이트 (failed)
      await db.update(voiceRecords)
        .set({ emailStatus: "failed", emailError: emailErr.message })
        .where(eq(voiceRecords.id, insertedRecord.id));

      return NextResponse.json({
        success: true,
        message: "Voice transcripted and saved to DB, but email delivery failed",
        error: emailErr.message,
        data: { id: insertedRecord.id, transcript, summary }
      });
    }

  } catch (error: any) {
    console.error("[API] 치명적 에러 발생:", error.message);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
