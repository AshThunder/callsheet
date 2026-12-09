import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function SignedOut({ what }: { what: string }) {
  return (
    <Card>
      <CardHeader><CardTitle>Sign in to see {what}</CardTitle><CardDescription>Accounts are free and there is nothing to stake. Local mode on the home page works without one.</CardDescription></CardHeader>
      <CardContent><Button render={<Link href="/auth/sign-in" />} nativeButton={false} className="h-11">Sign in</Button></CardContent>
    </Card>
  );
}
