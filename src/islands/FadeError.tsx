import { FadePhase } from "../enums/FadePhase";
import { useEffect, useRef, useState } from "preact/hooks";

interface FadeErrorProps {
  readonly message: string;
  readonly className: string;
  /** CSS class prefix of the transition triplets (`<prefix>-enter`, `-enter-start`, `-enter-end`, `-leave…`). */
  readonly transitionPrefix: string;
  readonly enterMs: number;
  readonly leaveMs: number;
}

/** Reproduces Alpine's x-show + x-transition:enter/leave class choreography for an alert paragraph. */
export default function FadeError({ message, className, transitionPrefix, enterMs, leaveMs }: FadeErrorProps) {
  const [phase, setPhase] = useState<FadePhase>(FadePhase.Hidden);
  const lastMessage = useRef(message);
  if (message) lastMessage.current = message;

  useEffect(() => {
    let frameId = 0;
    let timerId = 0;
    const afterFrames = (next: () => void) => {
      frameId = requestAnimationFrame(() => {
        frameId = requestAnimationFrame(next);
      });
    };
    if (message) {
      setPhase(FadePhase.EnterStart);
      afterFrames(() => {
        setPhase(FadePhase.EnterEnd);
        timerId = window.setTimeout(() => {
          setPhase(FadePhase.Shown);
        }, enterMs);
      });
    } else {
      setPhase((current) => (current === FadePhase.Hidden ? current : FadePhase.LeaveStart));
      afterFrames(() => {
        setPhase((current) => (current === FadePhase.Hidden ? current : FadePhase.LeaveEnd));
        timerId = window.setTimeout(() => {
          setPhase(FadePhase.Hidden);
        }, leaveMs);
      });
    }
    return () => {
      cancelAnimationFrame(frameId);
      clearTimeout(timerId);
    };
  }, [message, enterMs, leaveMs]);

  const transitionClasses: Record<FadePhase, string> = {
    [FadePhase.Hidden]: "",
    [FadePhase.EnterStart]: `${transitionPrefix}-enter ${transitionPrefix}-enter-start`,
    [FadePhase.EnterEnd]: `${transitionPrefix}-enter ${transitionPrefix}-enter-end`,
    [FadePhase.Shown]: "",
    [FadePhase.LeaveStart]: `${transitionPrefix}-leave ${transitionPrefix}-leave-start`,
    [FadePhase.LeaveEnd]: `${transitionPrefix}-leave ${transitionPrefix}-leave-end`,
  };
  const classes = [className, transitionClasses[phase]].filter(Boolean).join(" ");

  return (
    <p className={classes} role="alert" hidden={phase === FadePhase.Hidden}>
      {lastMessage.current}
    </p>
  );
}
