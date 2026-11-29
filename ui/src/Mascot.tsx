export function HandMascot({ suited = false }: { suited?: boolean }) {
  return <img
    className="hand-mascot"
    src={suited ? "/illustrations/handover-mascot-suited.png" : "/illustrations/handover-mascot.png"}
    alt="A friendly hand mascot holding a folder"
  />;
}
