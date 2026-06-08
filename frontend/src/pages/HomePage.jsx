import Hero from "../components/Hero";
import About from "../components/About";
import Skills from "../components/Skills";
import Projects from "../components/Projects";
import Resume from "../components/Resume";
import Education from "../components/Education";
import Certifications from "../components/Certifications";
import Communities from "../components/Communities";
import Contact from "../components/Contact";

function HomePage() {
  return (
    <main>
      <Hero />
      <About />
      <Skills />
      <Projects />
      <Resume />
      <Education />
      <Certifications />
      <Communities />
      <Contact />
    </main>
  );
}

export default HomePage;
