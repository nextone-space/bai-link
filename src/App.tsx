import { Route, Routes } from "react-router-dom";
import Home from "./routes/Home";
import ExercisePage from "./routes/Exercise";
import Review from "./routes/Review";
import Grade from "./routes/Grade";
import Keys from "./routes/Keys";
import Guide from "./routes/Guide";
import Check from "./routes/Check";
import { AiSettingsDialog } from "./components/AiSettings";
import { Header } from "./components/Shell";

export default function App() {
  return (
    <>
    <AiSettingsDialog />
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/f/*" element={<Home />} />
      <Route path="/ex/*" element={<ExercisePage />} />
      <Route path="/r" element={<Review />} />
      <Route path="/grade" element={<Grade />} />
      <Route path="/guide" element={<Guide />} />
      <Route path="/check" element={<Check />} />
      <Route path="/keys" element={<Keys />} />
      <Route path="*" element={<div className="page"><Header /><main className="main"><h1>Không tìm thấy trang</h1></main></div>} />
    </Routes>
    </>
  );
}
