"use client";

import { useAuth } from "@/lib/auth/AuthContext";
import { Card } from "@/components/Card";
import { PageHeader } from "@/components/PageHeader";
import { Building2, Mail, Shield, AlertCircle } from "lucide-react";

export default function GovernmentSettings() {
  const { user } = useAuth();

  return (
    <div className="space-y-6 animate-slide-up bg-[#F1F5F9] -m-6 md:-m-8 p-6 md:p-8 rounded-3xl min-h-[calc(100vh-4rem)] font-sans">
      
      <div className="max-w-4xl mx-auto flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
        <div>
          <h1 className="text-[28px] md:text-[32px] font-bold text-[#0F172A]">Portal Settings</h1>
          <p className="text-[14px] md:text-[16px] text-[#64748B] mt-2">Manage your government account profile and security preferences.</p>
        </div>
      </div>

      <div className="max-w-4xl mx-auto space-y-6">
        <div className="xl:col-span-2 space-y-6">
          <Card className="p-0 bg-white border border-[#E2E8F0] shadow-sm rounded-xl overflow-hidden">
            <div className="p-6 md:p-8 border-b border-[#E2E8F0] bg-white">
              <h3 className="text-[18px] md:text-[20px] font-semibold text-[#0F172A]">Account Settings</h3>
              <p className="text-[13px] md:text-[14px] text-[#64748B] mt-1">Manage your government account preferences.</p>
            </div>
            
            <div className="p-6 md:p-8 bg-white">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                
                <div className="p-5 bg-white border border-[#E2E8F0] shadow-sm rounded-xl flex items-start gap-4">
                  <div className="w-10 h-10 rounded-full bg-[#F1F5F9] border border-[#E2E8F0] flex items-center justify-center shrink-0">
                    <Building2 size={18} className="text-[#475569]" />
                  </div>
                  <div>
                    <p className="text-[14px] font-medium text-[#64748B] mb-1">Organization Name</p>
                    <p className="text-[16px] font-bold text-[#0F172A]">{user?.fullName || "Dhaka North City Corp"}</p>
                  </div>
                </div>

                <div className="p-5 bg-white border border-[#E2E8F0] shadow-sm rounded-xl flex items-start gap-4">
                  <div className="w-10 h-10 rounded-full bg-[#F1F5F9] border border-[#E2E8F0] flex items-center justify-center shrink-0">
                    <Mail size={18} className="text-[#475569]" />
                  </div>
                  <div>
                    <p className="text-[14px] font-medium text-[#64748B] mb-1">Official Email</p>
                    <p className="text-[16px] font-bold text-[#0F172A]">{user?.email || "admin@gov.bd"}</p>
                  </div>
                </div>

              </div>
            </div>
          </Card>

          <Card className="p-0 bg-white border border-[#E2E8F0] shadow-sm rounded-xl overflow-hidden">
            <div className="p-6 md:p-8 border-b border-[#E2E8F0] bg-white">
              <h3 className="text-[18px] md:text-[20px] font-semibold text-[#0F172A]">Security Settings</h3>
              <p className="text-[13px] md:text-[14px] text-[#64748B] mt-1">Manage authentication and access.</p>
            </div>
            
            <div className="divide-y divide-[#E2E8F0]">
              <div className="p-6 md:p-8 bg-white hover:bg-[#F8FAFC] transition-colors">
                <div className="flex flex-col lg:flex-row items-start gap-5 p-6 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl">
                  <div className="w-12 h-12 rounded-full bg-white border border-[#E2E8F0] flex items-center justify-center shrink-0 shadow-sm">
                    <Shield size={22} className="text-[#475569]" />
                  </div>
                  <div className="flex-1 w-full">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
                      <h4 className="text-[16px] font-bold text-[#0F172A]">Enterprise Access Level</h4>
                      <div className="flex items-center gap-2 px-3.5 py-1.5 bg-[#F0FDF4] border border-[#166534]/20 rounded-full shadow-sm w-fit">
                        <div className="w-2 h-2 rounded-full bg-[#166534]" />
                        <span className="text-[#166534] text-[12px] font-bold uppercase tracking-wider">Government Analytics Read-Only</span>
                      </div>
                    </div>
                    
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="p-5 bg-white border border-[#E2E8F0] rounded-xl shadow-sm">
                        <p className="text-[13px] text-[#64748B] font-bold uppercase tracking-wider mb-2">Permissions:</p>
                        <p className="text-[15px] text-[#0F172A] font-medium flex items-center gap-2">
                          <span className="text-[#166534] font-bold">✓</span> View analytics and reports
                        </p>
                      </div>
                      <div className="p-5 bg-white border border-[#E2E8F0] rounded-xl shadow-sm">
                        <p className="text-[13px] text-[#64748B] font-bold uppercase tracking-wider mb-2">Restrictions:</p>
                        <p className="text-[15px] text-[#0F172A] font-medium flex items-center gap-2">
                          <span className="text-[#D97706] font-bold">⚠</span> Cannot modify operational records
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="p-6 md:px-8 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-white hover:bg-[#F8FAFC] transition-colors">
                <div>
                  <p className="text-[15px] md:text-[16px] font-medium text-[#0F172A]">Account Password</p>
                  <p className="text-[13px] md:text-[14px] text-[#475569] mt-0.5">Manage your secure access credentials.</p>
                </div>
                <a 
                  href="/forgot-password" 
                  className="px-6 py-2.5 bg-[#166534] text-white text-[14px] font-semibold rounded-lg hover:bg-[#14532D] transition-colors shadow-sm whitespace-nowrap"
                >
                  Reset Password
                </a>
              </div>
            </div>
          </Card>

          <Card className="p-5 md:p-6 bg-[#F0F9FF] border border-[#BAE6FD] shadow-sm rounded-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div className="flex items-start gap-4">
              <div className="w-10 h-10 rounded-full bg-white flex items-center justify-center shrink-0 shadow-sm border border-[#E0F2FE]">
                <AlertCircle size={20} className="text-[#0284C7]" />
              </div>
              <div>
                <h3 className="text-[15px] font-bold text-[#0369A1] mb-1">System Notice</h3>
                <p className="text-[14px] text-[#075985]">
                  Role changes and organizational updates require approval from municipal IT administrators.
                </p>
              </div>
            </div>
            
            <div className="flex items-center gap-3 px-5 py-2.5 bg-white border border-[#BAE6FD] rounded-full shadow-sm shrink-0 w-full md:w-auto">
              <div className="w-6 h-6 rounded-full bg-[#F0FDF4] border border-[#166534]/20 flex items-center justify-center">
                <Shield size={12} className="text-[#166534]" />
              </div>
              <div className="flex flex-col">
                <span className="text-[13px] font-bold text-[#0F172A] leading-tight uppercase tracking-wide">GOVERNMENT</span>
                <span className="text-[11px] font-medium text-[#64748B] leading-tight">Read-Only Access</span>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
