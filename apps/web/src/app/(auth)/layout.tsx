export default function AuthLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <div className="min-h-screen flex items-center justify-center p-4 relative overflow-hidden">
            {/* Gradient mesh background */}
            <div className="absolute inset-0 bg-[var(--background)]" />
            <div className="absolute top-[-20%] left-[-10%] w-[600px] h-[600px] bg-purple-600/8 rounded-full blur-[120px]" />
            <div className="absolute bottom-[-20%] right-[-10%] w-[500px] h-[500px] bg-blue-600/6 rounded-full blur-[100px]" />
            <div className="absolute top-[30%] right-[20%] w-[300px] h-[300px] bg-violet-600/4 rounded-full blur-[80px]" />

            <div className="relative w-full max-w-md animate-scale-in">
                {children}
            </div>
        </div>
    );
}
