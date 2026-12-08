import type { Metadata } from "next";
import Link from "next/link";
import BackofficeLoginForm from "@/components/backoffice/BackofficeLoginForm";
import styles from "./login.module.css";

export const metadata: Metadata = {
    title: "Admin Sign-in",
};

export default function AdminLoginPage() {
    return (
        <div className={styles.page}>
            <div className={styles.card}>
                <h1 className={styles.title}>Admin — OTA Station</h1>
                <p className={styles.subtitle}>Sign in with a system administrator account</p>
                <BackofficeLoginForm emailPlaceholder="admin@example.com" />
                <p className={styles.switchPortal}>
                    Hotel owner or staff? <Link href="/partner/login">Sign in to Partner</Link>
                </p>
            </div>
        </div>
    );
}
