import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'เกิดข้อผิดพลาดที่ไม่คาดคิด',
    };
  }

  render() {
    if (this.state.hasError) {
      let friendly = this.state.message;
      try {
        const parsed = JSON.parse(this.state.message);
        if (parsed?.error) {
          friendly = `สิทธิ์การเข้าถึงข้อมูล (${parsed.operationType || 'read'} ${parsed.path || ''}): ${parsed.error}`;
        }
      } catch {
        // Plain error message
      }

      return (
        <div className="min-h-screen bg-[#FBF9F7] flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-white border border-[#E9E4EE] rounded-3xl p-6 text-center shadow-sm">
            <div className="w-12 h-12 rounded-2xl bg-[#FFF0EB] text-[#C84B31] flex items-center justify-center mx-auto mb-4">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h2 className="text-lg font-bold text-[#1E1B2E] mb-2">ขออภัย ระบบพบข้อขัดข้องชั่วคราว</h2>
            <p className="text-sm text-[#5E5873] mb-6 break-words">{friendly}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#E85D75] text-white text-sm font-semibold hover:bg-[#D64560] transition-colors min-h-[44px]"
            >
              <RefreshCw className="w-4 h-4" />
              <span>โหลดหน้าใหม่</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
