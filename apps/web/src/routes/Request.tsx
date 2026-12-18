// /start/request: the request card. Its draft rides in history.state.
// A stub until its lane fills it in: it names itself inside the page column.
import { Footer } from "../ui/Footer";
import { TopBar } from "../ui/TopBar";

export function Request() {
  return (
    <>
      <TopBar />
      <main className="page">
        <h1 className="title">Request</h1>
      </main>
      <Footer />
    </>
  );
}
