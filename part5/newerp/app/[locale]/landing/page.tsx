import React from "react";
import type { Metadata } from "next";
import HomePage from "../page";

export const metadata: Metadata = {
  title: "ERB Cloud — Enterprise SaaS HR, Payroll & Financial Accounting Platform",
  description: "Streamline employee lifecycles, attendance, leaves, loans, and automated payroll runs connected directly to your General Ledger chart of accounts.",
};

export default function LandingPage() {
  return <HomePage />;
}