import { NavLink } from 'react-router-dom';
import { codes, courses } from '../../features/study/worldProgress';

export function CourseMenu() {
  return (
    <nav className="course-menu" aria-label="Khóa học theo ngôn ngữ">
      {codes.map(code => (
        <NavLink className="course-name" key={code} to={courses[code][2]}>
          {courses[code][0]}
        </NavLink>
      ))}
    </nav>
  );
}
