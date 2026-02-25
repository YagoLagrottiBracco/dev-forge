import React from 'react';

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

const Sidebar: React.FC<SidebarProps> = ({ isOpen, onClose }) => {
  return (
    <div
      className={`fixed top-0 left-0 h-full w-64 bg-gradient-to-b from-[#9370DB] to-[#ADFF2F] shadow-lg z-20 transition-transform duration-300 ${
        isOpen ? 'translate-x-0' : '-translate-x-full'
      }`}
    >
      <div className="h-full flex flex-col justify-between p-6">
        <div>
          <h2 className="text-2xl font-bold mb-4 text-white">Menu</h2>
          <nav>
            <ul className="space-y-2">
              <li>
                <a
                  href="#"
                  className="block px-4 py-2 rounded-md hover:bg-gray-200 hover:text-gray-800 transition-colors duration-200 text-white"
                >
                  Home
                </a>
              </li>
              <li>
                <a
                  href="#"
                  className="block px-4 py-2 rounded-md hover:bg-gray-200 hover:text-gray-800 transition-colors duration-200 text-white"
                >
                  About
                </a>
              </li>
              <li>
                <a
                  href="#"
                  className="block px-4 py-2 rounded-md hover:bg-gray-200 hover:text-gray-800 transition-colors duration-200 text-white"
                >
                  Services
                </a>
              </li>
              <li>
                <a
                  href="#"
                  className="block px-4 py-2 rounded-md hover:bg-gray-200 hover:text-gray-800 transition-colors duration-200 text-white"
                >
                  Contact
                </a>
              </li>
            </ul>
          </nav>
        </div>
        <button
          onClick={onClose}
          className="bg-gray-200 hover:bg-gray-300 text-gray-800 font-bold py-2 px-4 rounded transition-colors duration-200"
        >
          Close
        </button>
      </div>
    </div>
  );
};

export default Sidebar;