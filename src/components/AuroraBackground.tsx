// Fixed, decorative background: four blurred blobs in the brand colors drifting slowly.
// Pure CSS (see .blob in globals.css), hidden from screen readers, frozen for reduced motion.
export default function AuroraBackground() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div className="blob" style={{ width: "55vmax", height: "55vmax", left: "-18vmax", top: "-20vmax", background: "#FF8F63", opacity: 0.45, animationName: "drift-a" }} />
      <div className="blob" style={{ width: "50vmax", height: "50vmax", right: "-20vmax", top: "10vh", background: "#7590FF", opacity: 0.4, animationName: "drift-b", animationDuration: "26s" }} />
      <div className="blob" style={{ width: "45vmax", height: "45vmax", left: "10vw", bottom: "-22vmax", background: "#5EEAD4", opacity: 0.4, animationName: "drift-c", animationDuration: "30s" }} />
      <div className="blob" style={{ width: "30vmax", height: "30vmax", right: "5vw", bottom: "5vh", background: "#FFE14D", opacity: 0.35, animationName: "drift-a", animationDuration: "34s" }} />
    </div>
  );
}
