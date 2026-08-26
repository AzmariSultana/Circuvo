"use client";

import { useAuth } from "@/lib/auth/AuthContext";
import { Card } from "@/components/Card";
import { PageHeader } from "@/components/PageHeader";
import { Building2, Mail, Shield, AlertCircle } from "lucide-react";

export default function GovernmentSettings() {
  const { user } = useAuth();

  return (
    <div className="space-y-8 animate-slide-up bg-[#F8FAFC] -m-6 md:-m-8 p-6 md:p-8 rounded-3xl min-h-[calc(100vh-4rem)]">
      <PageHeader
        title="Portal Settings"
        subtitle="View your administrative access profile."
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <Card className="p-6 bg-white border border-[#E2E8F0] shadow-sm">
            <h3 className="text-lg font-bold text-[#0F172A] mb-6">Profile Information</h3>
            
            <div className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-[#475569] mb-1">Organization Name</label>
                <div className="flex items-center gap-3 px-4 py-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg">
                  <Building2 size={18} className="text-[#64748B]" />
                  <span className="text-[#0F172A] font-medium">{user?.fullName || "Municipal Government"}</span>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-[#475569] mb-1">Official Email Address</label>
                <div className="flex items-center gap-3 px-4 py-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg">
                  <Mail size={18} className="text-[#64748B]" />
                  <span className="text-[#0F172A] font-medium">{user?.email}</span>
                </div>
              </div>
            </div>
          </Card>

          <Card className="p-6 bg-white border border-[#E2E8F0] shadow-sm">
            <h3 className="text-lg font-bold text-[#0F172A] mb-4">Security Overview</h3>
            <div className="flex items-start gap-4 p-4 bg-[#F0FDF4] border border-[#166534]/20 rounded-xl mb-6">
              <div className="w-10 h-10 rounded-full bg-[#166534]/10 flex items-center justify-center shrink-0">
                <Shield size={20} className="text-[#166534]" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-[#0F172A]">Enterprise Access Level</h4>
                <p className="text-sm text-[#475569] mt-1 leading-relaxed">
                  Your account is granted <strong>Government Analytics Read-Only</strong> access. You have unrestricted visibility into municipality-wide waste management data but cannot modify operational records or collector assignments.
                </p>
              </div>
            </div>

            <div className="border-t border-[#E2E8F0] pt-6">
              <h4 className="text-sm font-bold text-[#0F172A] mb-4">Authentication</h4>
              <div className="flex items-center justify-between p-4 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl">
                <div>
                  <p className="text-sm font-medium text-[#0F172A]">Account Password</p>
                  <p className="text-xs text-[#475569] mt-0.5">Manage your secure access credentials</p>
                </div>
                <a 
                  href="/forgot-password" 
                  className="px-4 py-2 bg-white border border-[#E2E8F0] text-[#0F172A] text-sm font-medium rounded-lg hover:bg-[#F8FAFC] hover:text-[#166534] transition-colors shadow-sm"
                >
                  Reset Password
                </a>
              </div>
            </div>
          </Card>
        </div>

        <div>
          <Card className="p-6 bg-[#0F172A] text-white shadow-xl">
            <div className="flex items-center gap-2 text-[#34D399] mb-4">
              <AlertCircle size={20} />
              <h3 className="font-semibold tracking-wide">System Notice</h3>
            </div>
            <p className="text-sm text-[#94A3B8] leading-relaxed mb-6">
              Core account modifications (role changes, organizational transfers) must be requested through the central municipal IT department. This portal enforces strict immutability for official analytics accounts.
            </p>
            <div className="p-4 rounded-lg bg-[#1E293B]/50 border border-[#1E293B]">
              <p className="text-xs text-[#94A3B8] font-medium mb-1">Current Role</p>
              <p className="text-sm font-bold text-white uppercase tracking-wider">{user?.role}</p>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
