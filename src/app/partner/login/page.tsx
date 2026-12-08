import type { Metadata } from "next";
import Link from "next/link";
import BrandLogo from "@/components/BrandLogo/BrandLogo";
import BackofficeLoginForm from "@/components/backoffice/BackofficeLoginForm";
import styles from "./login.module.css";

export const metadata: Metadata = {
    title: "Partner Sign-in",
};

export default function PartnerLoginPage() {
    return (
        <div className={styles.page}>
            <div className={styles.card}>
                <div className={styles.brand}>
                    <BrandLogo />
                    <span className={styles.badge}>Partner</span>
                </div>
                <div>
                    <h1 className={styles.title}>Hotel management sign-in</h1>
                    <p className={styles.subtitle}>For hotel owners and staff. Accounts are issued by OTA Station.</p>
                </div>
                <BackofficeLoginForm emailPlaceholder="you@hotel.com" />
                <p className={styles.switchPortal}>
                    System administrator? <Link href="/admin/login">Sign in to Admin</Link>
                </p>
            </div>
        </div>
    );
}
