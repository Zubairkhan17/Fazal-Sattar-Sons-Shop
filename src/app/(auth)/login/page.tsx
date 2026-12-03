import React from "react";
import { isSupabaseServerConfigured } from "@/lib/supabase/server";
import { LoginForm } from "@/components/modules/auth/login-form";
import { Wheat } from "lucide-react";

export default function LoginPage() {
  const configured = isSupabaseServerConfigured();

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-primary text-white shadow-sm">
            <Wheat className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Fazal Sattar &amp; Sons
          </h1>
          <p className="text-sm text-muted-foreground">
            Rice Business Management &amp; Khata System
          </p>
        </div>

        <LoginForm supabaseConfigured={configured} />
      </div>
    </div>
  );
}
