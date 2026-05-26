import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { voiceRecords } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import nodemailer from "nodemailer";

// 1. 전체 기록 조회 API (최신순 50개)
export async function GET() {
  try {
    console.log("[API] 음성 분석 기록 목록 조회");
    const records = await db
      .select()
      .from(voiceRecords)
      .orderBy(desc(voiceRecords.createdAt))
      .limit(50);
      
    return NextResponse.json({ success: true, data: records });
  } catch (error: any) {
    console.error("[API] 기록 조회 에러:", error.message);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// 2. 이메일 재발송 API
export async function POST(req: NextRequest) {
  try {
    const { id } = await req.json();
    if (!id) {
      return NextResponse.json({ error: "Missing record ID" }, { status: 400 });
    }

    console.log(`[API] 이메일 재발송 요청 수신. ID: ${id}`);
    
    // DB에서 대상 기록 조회
    const [record] = await db
      .select()
      .from(voiceRecords)
      .where(eq(voiceRecords.id, id))
      .limit(1);

    if (!record) {
      return NextResponse.json({ error: "Record not found" }, { status: 404 });
    }

    const gmailUser = process.env.GMAIL_USER || "vip7612@gmail.com";
    const gmailPass = process.env.GMAIL_PASS;

    if (!gmailPass) {
      return NextResponse.json({ error: "Gmail credentials not configured on server" }, { status: 500 });
    }

    // Nodemailer SMTP 설정
    const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: gmailUser,
        pass: gmailPass
      }
    });

    // 메일 템플릿 재구성
    const mailHtml = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 12px; background-color: #ffffff; color: #1a202c;">
        <div style="text-align: center; border-bottom: 2px solid #edf2f7; padding-bottom: 20px; margin-bottom: 20px;">
          <h2 style="color: #4a5568; margin: 0; font-size: 20px;">Antigravity Voice Automation (재발송)</h2>
          <p style="color: #a0aec0; margin: 5px 0 0 0; font-size: 13px;">이메일 전송에 실패했던 음성 메모 리포트입니다.</p>
        </div>
        
        <div style="margin-bottom: 25px;">
          <h3 style="color: #2b6cb0; font-size: 15px; margin-top: 0; border-left: 3px solid #3182ce; padding-left: 10px;">📋 핵심 요약</h3>
          <div style="background-color: #f7fafc; padding: 15px; border-radius: 8px; font-size: 14px; line-height: 1.6; color: #2d3748; white-space: pre-line;">
            ${record.summary}
          </div>
        </div>

        <div style="margin-bottom: 25px;">
          <h3 style="color: #4a5568; font-size: 14px; margin-top: 0;">🎙️ 원본 받아쓰기 (STT)</h3>
          <div style="font-size: 13px; line-height: 1.6; color: #718096; max-height: 150px; overflow-y: auto; padding: 10px; border: 1px dashed #e2e8f0; border-radius: 6px; background-color: #fafafa; white-space: pre-line;">
            ${record.transcript}
          </div>
        </div>
        
        <div style="border-top: 1px solid #edf2f7; padding-top: 15px; text-align: center; font-size: 11px; color: #a0aec0;">
          본 메일은 안티그래비티 음성 녹음 단축어 서비스를 통해 수동 재발송되었습니다.<br/>
          수신인: ${gmailUser} | 원본 생성시각: ${record.createdAt.toLocaleString("ko-KR")}
        </div>
      </div>
    `;

    console.log(`[API] 이메일 재발송 시작... 수신처: ${gmailUser}`);
    await transporter.sendMail({
      from: `"Antigravity Assistant" <${gmailUser}>`,
      to: gmailUser,
      subject: `[재발송][Antigravity Voice] 음성 분석 리포트: ${record.summary.split("\n")[0].substring(0, 30)}...`,
      html: mailHtml
    });

    console.log("[API] 이메일 재발송 성공");

    // DB 상태 업데이트
    await db.update(voiceRecords)
      .set({ emailStatus: "sent", emailError: null })
      .where(eq(voiceRecords.id, id));

    return NextResponse.json({ success: true, message: "Email resent successfully" });

  } catch (error: any) {
    console.error("[API] 이메일 재발송 에러:", error.message);
    
    // 요청했던 ID가 파악 가능한 경우 DB에 실패 기록 남기기
    try {
      const { id } = await req.json();
      if (id) {
        await db.update(voiceRecords)
          .set({ emailStatus: "failed", emailError: error.message })
          .where(eq(voiceRecords.id, id));
      }
    } catch {}

    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
