import { Button } from "@/components/ui/button";
import Link from 'next/link';
import { User, Shield, CreditCard, Plug, LogOut, BarChart } from 'lucide-react';
import { useAuth } from "@/context/auth-context";

export default function SettingsLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    // We can't use hooks in server component layout easily, but this file is likely used in client component context?
    // Actually, layouts are server components by default.
    // To access context, we need a client component wrapper or just the sidebar as client.

    return (
        <div className="flex flex-col md:flex-row gap-8 p-6 min-h-screen bg-[var(--background)]">
            <aside className="w-full md:w-64 space-y-2">
                <div className="mb-4 px-4 text-lg font-semibold tracking-tight">
                    Settings
                </div>
                <nav className="space-y-1">
                    <SettingsLink href="/settings/profile" icon={User}>Profile</SettingsLink>
                    <SettingsLink href="/settings/usage" icon={BarChart}>Usage & Costs</SettingsLink>
                    <SettingsLink href="/settings/security" icon={Shield}>Security</SettingsLink>
                    <SettingsLink href="/settings/billing" icon={CreditCard}>Billing</SettingsLink>
                    <SettingsLink href="/settings/integrations" icon={Plug}>Integrations</SettingsLink>
                </nav>
            </aside>
            <div className="flex-1 max-w-4xl">
                {children}
            </div>
        </div>
    );
}

function SettingsLink({ href, icon: Icon, children }: { href: string; icon: any; children: React.ReactNode }) {
    return (
        <Link href={href}>
            <Button variant="ghost" className="w-full justify-start gap-2">
                <Icon className="w-4 h-4" />
                {children}
            </Button>
        </Link>
    );
}
