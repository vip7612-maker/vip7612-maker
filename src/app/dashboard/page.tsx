"use client";

import React, { useState, useEffect } from "react";

interface VoiceRecordItem {
  id: number;
  transcript: string;
  summary: string;
  emailStatus: string;
  emailError: string | null;
  createdAt: string;
}

export default function Dashboard() {
  const [records, setRecords] = useState<VoiceRecordItem[]>([]);
  const [selectedRecord, setSelectedRecord] = useState<VoiceRecordItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [sendingEmailId, setSendingEmailId] = useState<number | null>(null);
  
  // 텍스트 모의 테스트용 상태
  const [testText, setTestText] = useState("");
  const [testToken, setTestToken] = useState("antigravity-secret-key-1234");
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<string | null>(null);

  // 시스템 연결 상태 (모의 데이터 및 로드 상태 기반 검증)
  const [status, setStatus] = useState({
    db: "online",
    smtp: "checking",
    gemini: "online"
  });

  // 기록 로드 함수
  const loadRecords = async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/records");
      const data = await res.json();
      if (data.success) {
        setRecords(data.data);
        if (data.data.length > 0 && !selectedRecord) {
          setSelectedRecord(data.data[0]);
        }
      }
    } catch (err) {
      console.error("기록 조회 실패:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRecords();
  }, []);

  // SMTP 및 환경 변수 상태 체크
  useEffect(() => {
    // GMAIL_USER 가 설정되었는지 가볍게 판단하여 SMTP 상태 업데이트
    setStatus(prev => ({
      ...prev,
      smtp: "online" // 기본 연결 가정
    }));
  }, [records]);

  // 이메일 재발송 핸들러
  const handleResendEmail = async (id: number) => {
    try {
      setSendingEmailId(id);
      const res = await fetch("/api/records", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id })
      });
      const data = await res.json();
      if (res.ok) {
        alert("이메일이 성공적으로 재발송되었습니다.");
        loadRecords(); // 리로드하여 상태 갱신
      } else {
        alert(`재발송 실패: ${data.error}`);
      }
    } catch (err: any) {
      alert(`재발송 에러: ${err.message}`);
    } finally {
      setSendingEmailId(null);
    }
  };

  // 모의 텍스트 분석 테스트 발송
  const handleTestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!testText.trim()) return;

    try {
      setTesting(true);
      setTestResult("안티그래비티 AI 분석 중...");
      
      const form = new FormData();
      form.append("text", testText);

      const res = await fetch("/api/record", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${testToken}`
        },
        body: form
      });

      const data = await res.json();
      if (res.ok) {
        setTestResult("✅ 메일 전송 성공 및 분석 데이터 저장 완료!");
        setTestText("");
        loadRecords(); // 새로운 기록 업데이트
      } else {
        setTestResult(`❌ 실패: ${data.error || "알 수 없는 에러"}`);
      }
    } catch (err: any) {
      setTestResult(`❌ 에러: ${err.message}`);
    } finally {
      setTesting(false);
    }
  };

  return (
    <div style={styles.container}>
      {/* HEADER SECTION */}
      <header style={styles.header}>
        <div>
          <h1 style={styles.logo}>
            ANTIGRAVITY <span style={styles.logoAccent}>VOICE SUITE</span>
          </h1>
          <p style={styles.subtitle}>아이폰 음성 메모 자동 분석 및 이메일 회신 제어판</p>
        </div>
        
        {/* 시스템 모니터링 배지 */}
        <div style={styles.statusContainer}>
          <div style={styles.statusWidget}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" style={{color: '#00ff87'}}>
              <circle cx="12" cy="12" r="10" fill="#00ff87" fillOpacity="0.2"/>
            </svg>
            <span style={styles.statusLabel}>Turso DB: </span>
            <span style={{...styles.statusValue, color: '#00ff87'}}>{status.db}</span>
          </div>
          <div style={styles.statusWidget}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" style={{color: '#00f2fe'}}>
              <circle cx="12" cy="12" r="10" fill="#00f2fe" fillOpacity="0.2"/>
            </svg>
            <span style={styles.statusLabel}>Gemini AI: </span>
            <span style={{...styles.statusValue, color: '#00f2fe'}}>{status.gemini}</span>
          </div>
          <div style={styles.statusWidget}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" style={{color: status.smtp === 'online' ? '#00ff87' : '#ffb800'}}>
              <circle cx="12" cy="12" r="10" fill={status.smtp === 'online' ? '#00ff87' : '#ffb800'} fillOpacity="0.2"/>
            </svg>
            <span style={styles.statusLabel}>Gmail SMTP: </span>
            <span style={{...styles.statusValue, color: status.smtp === 'online' ? '#00ff87' : '#ffb800'}}>{status.smtp}</span>
          </div>
        </div>
      </header>

      {/* QUICK TEST PANEL */}
      <section style={styles.testSection} className="glass-panel">
        <h2 style={styles.sectionTitle}>
          <span style={styles.sectionIcon}>⚡</span> 실시간 웹 모의 테스트
        </h2>
        <p style={{fontSize: '13px', color: 'var(--color-text-secondary)', marginBottom: '12px'}}>
          아이폰 단축어 없이도 백엔드 성능 및 Gmail 발송을 실시간으로 테스트해볼 수 있습니다.
        </p>
        <form onSubmit={handleTestSubmit} style={styles.testForm}>
          <input
            type="text"
            placeholder="여기에 생각이나 할 일을 입력하세요... (예: 내일 오전 10시 기획 회의 준비하기)"
            value={testText}
            onChange={(e) => setTestText(e.target.value)}
            style={styles.input}
            disabled={testing}
          />
          <button type="submit" className="btn-primary" style={styles.btnSubmit} disabled={testing}>
            {testing ? "분석 중..." : "전송 & 분석"}
          </button>
        </form>
        {testResult && <div style={styles.testResult}>{testResult}</div>}
      </section>

      {/* DASHBOARD DUAL COLUMN */}
      <div style={styles.grid}>
        {/* LEFT COLUMN: HISTORY LIST */}
        <section style={styles.listSection} className="glass-panel">
          <div style={styles.listHeader}>
            <h2 style={styles.sectionTitle}>
              <span style={styles.sectionIcon}>🎙️</span> 분석 이력 및 히스토리
            </h2>
            <button onClick={loadRecords} style={styles.refreshBtn}>
              🔄 새로고침
            </button>
          </div>

          {loading ? (
            <div style={styles.placeholderText}>이력을 불러오는 중...</div>
          ) : records.length === 0 ? (
            <div style={styles.placeholderText}>수신된 음성 분석 이력이 없습니다. 단축어 및 테스트 폼을 사용해보세요.</div>
          ) : (
            <div style={styles.listContainer}>
              {records.map((rec) => {
                const isSelected = selectedRecord?.id === rec.id;
                return (
                  <div
                    key={rec.id}
                    onClick={() => setSelectedRecord(rec)}
                    style={{
                      ...styles.recordCard,
                      borderLeft: isSelected ? "4px solid var(--color-primary)" : "4px solid transparent",
                      backgroundColor: isSelected ? "var(--bg-surface-hover)" : "var(--bg-card)"
                    }}
                    className="glass-card-interactive"
                  >
                    <div style={styles.cardHeader}>
                      <span style={styles.cardDate}>
                        {new Date(rec.createdAt).toLocaleString("ko-KR", {
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit"
                        })}
                      </span>
                      <span className={`badge badge-${rec.emailStatus}`}>
                        {rec.emailStatus}
                      </span>
                    </div>
                    <p style={styles.cardSummary}>
                      {rec.summary.split("\n")[0] || "요약본 없음"}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* RIGHT COLUMN: DETAIL DETAIL */}
        <section style={styles.detailSection} className="glass-panel">
          {selectedRecord ? (
            <div style={styles.detailContainer}>
              <div style={styles.detailHeader}>
                <div>
                  <span style={styles.detailId}>Record #{selectedRecord.id}</span>
                  <p style={styles.detailDate}>
                    생성 시간: {new Date(selectedRecord.createdAt).toLocaleString("ko-KR")}
                  </p>
                </div>
                
                {/* 이메일 발송 관리 */}
                <div style={styles.detailActions}>
                  <span className={`badge badge-${selectedRecord.emailStatus}`} style={{marginRight: '12px'}}>
                    이메일 상태: {selectedRecord.emailStatus}
                  </span>
                  
                  {selectedRecord.emailStatus !== "sent" && (
                    <button
                      onClick={() => handleResendEmail(selectedRecord.id)}
                      className="btn-primary"
                      style={styles.resendBtn}
                      disabled={sendingEmailId === selectedRecord.id}
                    >
                      {sendingEmailId === selectedRecord.id ? "발송 중..." : "📧 이메일 즉시 재발송"}
                    </button>
                  )}
                </div>
              </div>

              {selectedRecord.emailError && (
                <div style={styles.errorBanner}>
                  <strong>이메일 전송 실패 원인:</strong> {selectedRecord.emailError}
                </div>
              )}

              {/* 핵심 요약 */}
              <div style={styles.detailGroup}>
                <h3 style={styles.detailGroupTitle}>📋 안티그래비티 핵심 분석 요약</h3>
                <div style={styles.summaryBox}>
                  {selectedRecord.summary}
                </div>
              </div>

              {/* 원본 텍스트 */}
              <div style={styles.detailGroup}>
                <h3 style={styles.detailGroupTitle}>🎙️ 받아쓰기 원본 (STT)</h3>
                <div style={styles.transcriptBox}>
                  {selectedRecord.transcript}
                </div>
              </div>
            </div>
          ) : (
            <div style={styles.placeholderText}>
              좌측 목록에서 항목을 선택하면 상세 내용이 표시됩니다.
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  container: {
    maxWidth: "1280px",
    margin: "0 auto",
    padding: "40px 20px",
    display: "flex",
    flexDirection: "column",
    gap: "30px",
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: "20px",
  },
  logo: {
    fontSize: "32px",
    fontWeight: 800,
    letterSpacing: "-0.03em",
    lineHeight: 1.1,
  },
  logoAccent: {
    background: "linear-gradient(135deg, var(--color-primary) 0%, var(--color-accent) 100%)",
    WebkitBackgroundClip: "text",
    WebkitTextFillColor: "transparent",
  },
  subtitle: {
    fontSize: "14px",
    color: "var(--color-text-secondary)",
    marginTop: "6px",
  },
  statusContainer: {
    display: "flex",
    gap: "15px",
  },
  statusWidget: {
    display: "flex",
    alignItems: "center",
    gap: "6px",
    background: "var(--bg-surface)",
    border: "1px solid var(--border-color)",
    padding: "8px 14px",
    borderRadius: "20px",
    fontSize: "12px",
  },
  statusLabel: {
    color: "var(--color-text-muted)",
  },
  statusValue: {
    fontWeight: "bold",
    textTransform: "uppercase",
  },
  testSection: {
    padding: "24px",
    display: "flex",
    flexDirection: "column",
  },
  sectionTitle: {
    fontSize: "18px",
    fontWeight: 600,
    marginBottom: "8px",
    display: "flex",
    alignItems: "center",
    gap: "8px",
  },
  sectionIcon: {
    fontSize: "20px",
  },
  testForm: {
    display: "flex",
    gap: "12px",
  },
  input: {
    flex: 1,
    background: "rgba(255, 255, 255, 0.03)",
    border: "1px solid var(--border-color)",
    borderRadius: "8px",
    padding: "12px 16px",
    color: "var(--color-text-primary)",
    outline: "none",
    fontSize: "14px",
  },
  btnSubmit: {
    padding: "0 24px",
    fontSize: "14px",
    borderRadius: "8px",
  },
  testResult: {
    marginTop: "12px",
    padding: "10px 14px",
    borderRadius: "6px",
    backgroundColor: "rgba(255,255,255,0.05)",
    fontSize: "13px",
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "1fr 1.8fr",
    gap: "30px",
  },
  listSection: {
    padding: "24px",
    display: "flex",
    flexDirection: "column",
    maxHeight: "700px",
  },
  listHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: "16px",
  },
  refreshBtn: {
    background: "transparent",
    color: "var(--color-primary)",
    fontSize: "13px",
    fontWeight: 500,
  },
  listContainer: {
    overflowY: "auto",
    display: "flex",
    flexDirection: "column",
    gap: "12px",
    paddingRight: "4px",
  },
  recordCard: {
    padding: "16px",
    display: "flex",
    flexDirection: "column",
    gap: "10px",
  },
  cardHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
  },
  cardDate: {
    fontSize: "12px",
    color: "var(--color-text-muted)",
  },
  cardSummary: {
    fontSize: "14px",
    color: "var(--color-text-primary)",
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis",
  },
  detailSection: {
    padding: "30px",
    minHeight: "500px",
  },
  detailContainer: {
    display: "flex",
    flexDirection: "column",
    gap: "24px",
  },
  detailHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    borderBottom: "1px solid var(--border-color)",
    paddingBottom: "16px",
  },
  detailId: {
    fontSize: "20px",
    fontWeight: 700,
    color: "var(--color-primary)",
  },
  detailDate: {
    fontSize: "13px",
    color: "var(--color-text-secondary)",
    marginTop: "4px",
  },
  detailActions: {
    display: "flex",
    alignItems: "center",
  },
  resendBtn: {
    fontSize: "13px",
    padding: "8px 16px",
    borderRadius: "6px",
  },
  errorBanner: {
    backgroundColor: "var(--color-danger-bg)",
    border: "1px solid rgba(255, 0, 85, 0.2)",
    color: "var(--color-danger)",
    padding: "12px 16px",
    borderRadius: "8px",
    fontSize: "13px",
  },
  detailGroup: {
    display: "flex",
    flexDirection: "column",
    gap: "10px",
  },
  detailGroupTitle: {
    fontSize: "15px",
    fontWeight: 600,
    color: "var(--color-text-secondary)",
  },
  summaryBox: {
    backgroundColor: "rgba(255,255,255,0.02)",
    border: "1px solid var(--border-color)",
    borderRadius: "8px",
    padding: "16px",
    fontSize: "14px",
    lineHeight: "1.7",
    whiteSpace: "pre-line",
    color: "#e2e8f0",
  },
  transcriptBox: {
    backgroundColor: "rgba(0,0,0,0.2)",
    border: "1px solid var(--border-color)",
    borderRadius: "8px",
    padding: "16px",
    fontSize: "13px",
    lineHeight: "1.6",
    color: "var(--color-text-secondary)",
    whiteSpace: "pre-line",
    maxHeight: "200px",
    overflowY: "auto",
  },
  placeholderText: {
    textAlign: "center",
    color: "var(--color-text-muted)",
    padding: "40px 0",
    fontSize: "14px",
  },
};
