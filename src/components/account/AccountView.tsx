"use client";

import { useAuth } from "@/lib/auth";
import { AuthForm } from "./AuthForm";
import { AccountDashboard } from "./AccountDashboard";
import { ExploreMore } from "@/components/ui/ExploreMore";

export function AccountView() {
  const { user, ready } = useAuth();
  if (!ready)
    return (
      <div className="wrap pb-20 pt-14">
        <div className="h-[520px] animate-pulse rounded-3xl bg-chalk" />
      </div>
    );
  return (
    <>
      {user ? <AccountDashboard /> : <AuthForm />}
      <ExploreMore current="account" className="pb-20" />
    </>
  );
}
