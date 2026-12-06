"use client";

import { useActionState, useState } from "react";
import { Button, Input, SubmitButton } from "@/components/ui/controls";
import { InlineError, InlineSuccess } from "@/components/ui/primitives";
import { OtpInput } from "@/components/ui/otp-input";
import {
  confirmEmailChangeAction,
  startEmailChangeAction,
  type EmailChangeState,
} from "@/server/actions/email-change";

const INITIAL: EmailChangeState = { step: "start" };

function message(ar: boolean, code: EmailChangeState["code"]): string | null {
  switch (code) {
    case undefined: return null;
    case "invalid": return ar ? "أدخل بريدًا صحيحًا وكلمة المرور الحالية." : "Enter a valid email and your current password.";
    case "same": return ar ? "هذا هو بريدك الحالي بالفعل." : "That's already your email.";
    case "password": return ar ? "كلمة المرور غير صحيحة." : "That password isn't right.";
    case "no_password": return ar ? "حسابك ليس له كلمة مرور (الدخول عبر Google أو Facebook)، ولا يمكن تغيير البريد من هنا حاليًا." : "Your account has no password (you sign in with Google or Facebook), so its email can't be changed here yet.";
    case "unavailable": return ar ? "لا يمكن استخدام هذا البريد." : "That email can't be used.";
    case "throttled": return ar ? "محاولات كثيرة. انتظر قليلًا ثم حاول مجددًا." : "Too many attempts. Wait a moment and try again.";
    case "phone_account": return ar ? "حسابك مسجّل برقم الهاتف، ولا يوجد بريد لتغييره." : "Your account is registered with a phone number, so there is no email to change.";
    case "token": return ar ? "الرمز غير صحيح أو انتهت صلاحيته." : "That code is wrong or has expired.";
    default: return ar ? "تعذر إكمال الطلب. حاول مرة أخرى." : "Couldn't complete that. Try again.";
  }
}

const BOXES = ["current", "next"] as const;

/** Two steps: new email + password, then one 6-digit code from EACH mailbox, in either order. */
export function EmailChange({ ar }: { ar: boolean }) {
  // "Start again" remounts the flow: action state has no other reset.
  const [attempt, setAttempt] = useState(0);
  return <Flow key={attempt} ar={ar} onRestart={() => setAttempt((value) => value + 1)} />;
}

function Flow({ ar, onRestart }: { ar: boolean; onRestart: () => void }) {
  const [start, startAction] = useActionState(startEmailChangeAction, INITIAL);
  // One shared state for both boxes, so there is only one record of what is confirmed.
  const [confirm, confirmAction] = useActionState(confirmEmailChangeAction, INITIAL);

  if (confirm.step === "done") {
    return <InlineSuccess>{ar ? `تم تغيير بريدك إلى ${confirm.email}. تم تسجيل خروج جلساتك الأخرى.` : `Your email is now ${confirm.email}. Your other sessions were signed out.`}</InlineSuccess>;
  }

  if (start.step === "codes" && start.email) {
    const confirmed = confirm.confirmed ?? start.confirmed ?? { current: false, next: false };
    const general = confirm.code && !confirm.failed ? message(ar, confirm.code) : null;
    const text = {
      current: {
        label: ar ? "رمز بريدك الحالي" : "Code from your current email",
        done: ar ? "تم تأكيد البريد الحالي" : "Current email confirmed",
        button: ar ? "تأكيد رمز البريد الحالي" : "Confirm current email code",
      },
      next: {
        label: ar ? "رمز البريد الجديد" : "Code from your new email",
        done: ar ? "تم تأكيد البريد الجديد" : "New email confirmed",
        button: ar ? "تأكيد رمز البريد الجديد" : "Confirm new email code",
      },
    } as const;
    return (
      <div className="engineer-contact-form">
        <p className="engineer-contact-empty">{ar ? `أرسلنا رمزًا من 6 أرقام إلى بريدك الحالي، ورمزًا آخر إلى ${start.email}. لا يتغير شيء حتى يتم تأكيد الرمزين.` : `We sent a 6-digit code to your current email and another to ${start.email}. Nothing changes until both codes are confirmed.`}</p>
        {BOXES.map((box) => {
          if (confirmed[box]) return <InlineSuccess key={box}>{text[box].done}</InlineSuccess>;
          const error = confirm.failed === box ? message(ar, confirm.code) : null;
          return (
            <form key={box} action={confirmAction} className="engineer-contact-form">
              <input type="hidden" name="email" value={start.email} />
              <input type="hidden" name="which" value={box} />
              <label htmlFor={`email-code-${box}`}>{text[box].label}</label>
              <OtpInput id={`email-code-${box}`} name="token" error={Boolean(error)} />
              <SubmitButton size="sm" pendingLabel={ar ? "جارٍ التأكيد…" : "Confirming…"}>{text[box].button}</SubmitButton>
              {error ? <InlineError>{error}</InlineError> : null}
            </form>
          );
        })}
        {general ? <InlineError>{general}</InlineError> : null}
        <Button type="button" size="sm" variant="ghost" onClick={onRestart}>{ar ? "ابدأ من جديد" : "Start again"}</Button>
      </div>
    );
  }

  const error = message(ar, start.code);
  return (
    <form action={startAction} className="engineer-contact-form">
      <p className="engineer-contact-empty">{ar ? "تحتاج إلى الوصول لبريدك الحالي والجديد معًا. فقدت الحالي؟ تواصل مع الدعم." : "You need access to both your current and your new email. Lost the current one? Contact support."}</p>
      <label htmlFor="new-email">{ar ? "البريد الجديد" : "New email"}</label>
      <Input id="new-email" name="newEmail" type="email" autoComplete="off" dir="ltr" defaultValue={start.email ?? ""} required />
      <label htmlFor="current-password">{ar ? "كلمة المرور الحالية" : "Current password"}</label>
      <Input id="current-password" name="password" type="password" autoComplete="current-password" required />
      <SubmitButton size="sm" pendingLabel={ar ? "جارٍ الإرسال…" : "Sending…"}>{ar ? "إرسال الرمزين" : "Send code"}</SubmitButton>
      {error ? <InlineError>{error}</InlineError> : null}
    </form>
  );
}
