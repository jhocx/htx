import {BrowserRouter, NavLink, Route, Routes} from "react-router";
import CreateTaskPage from "./CreateTaskPage";
import TaskListPage from "./TaskListPage";

export default function App() {
  return (
    <BrowserRouter>
      <nav>
        <NavLink to="/">Tasks</NavLink>
        <NavLink to="/create">Create task</NavLink>
      </nav>
      <Routes>
        <Route path="/" element={<TaskListPage />} />
        <Route path="/create" element={<CreateTaskPage />} />
      </Routes>
    </BrowserRouter>
  );
}