/*! navbar.js — Navbar Netflix: dropdown, notifikasi, menu mobile, dan
    penerapan teks situs (SITE_TEXT) dari admin panel. */
function updateIslandShift(){var e=document.querySelectorAll(".dropdown-content.show, .notification.show, #mobileMenu.show").length>0;document.body.classList.toggle("navbar-menu-open",e)}function closeAllMenus(){for(var e=document.querySelectorAll(".dropdown-content.show, .notification.show, #mobileMenu.show"),t=0;t<e.length;t++)e[t].classList.remove("show");for(var o=document.querySelectorAll('.dropdown button[aria-haspopup="true"]'),n=0;n<o.length;n++)o[n].setAttribute("aria-expanded","false");updateIslandShift()}function toggleExclusiveMenu(e){var t=document.getElementById(e);if(!t)return!1;var o=!t.classList.contains("show");return o?(closeAllMenus(),t.classList.add("show")):t.classList.remove("show"),updateIslandShift(),o}function toggleDropdown(){var e=toggleExclusiveMenu("dropdownMenu"),t=document.querySelector('.dropdown button[aria-haspopup="true"]');t&&t.setAttribute("aria-expanded",e?"true":"false")}function toggleNotification(){toggleExclusiveMenu("notificationMenu")}function toggleSearchNotification(){toggleExclusiveMenu("searchNotification")}function toggleMobileMenu(){toggleExclusiveMenu("mobileMenu")}function applySiteText(){if(window.SITE_TEXT){var e=document.getElementById("searchNotification");if(e){var t=e.querySelector("p");t&&window.SITE_TEXT.searchNotification&&(t.textContent=window.SITE_TEXT.searchNotification)}var o=document.getElementById("notificationMenu");if(o&&Array.isArray(window.SITE_TEXT.notifications)){var n=window.SITE_TEXT.notifications.map(function(e){return"<p>"+String(e).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;")+"</p>"}).join("");n&&(o.innerHTML=n)}}}document.addEventListener("click",function(e){var t=e.target;if(t&&t.closest){var o=t.closest(".dropdown-content, .notification"),n=t.closest("button.nav-toggle");(o&&t.closest("a[href]")||!o&&!n)&&closeAllMenus()}}),"loading"===document.readyState?document.addEventListener("DOMContentLoaded",applySiteText):applySiteText();
/* Interactive feedback and micro-interactions for profile, notifications, search, hamburger */
document.addEventListener("DOMContentLoaded",function(){
  document.querySelectorAll(".nav-toggle, .dropdown button, button[onclick^='toggle']").forEach(function(btn){
    btn.addEventListener("click",function(){
      this.classList.add("scale-95");
      setTimeout(()=>{this.classList.remove("scale-95");},150);
    });
  });

  // Create Back to Top button dynamically if not present
  if(!document.getElementById("backToTopBtn")){
    var btt=document.createElement("button");
    btt.id="backToTopBtn";
    btt.className="back-to-top";
    btt.setAttribute("aria-label","Kembali ke atas");
    btt.innerHTML='<i class="fas fa-chevron-up"></i>';
    btt.onclick=function(){window.scrollTo({top:0,behavior:"smooth"});};
    document.body.appendChild(btt);
    window.addEventListener("scroll",function(){
      if(window.scrollY>300){
        btt.classList.add("show");
      }else{
        btt.classList.remove("show");
      }
    });
  }
});
/* Ripple micro-interaction pada semua tombol */
document.addEventListener("click",function(e){var b=e.target&&e.target.closest&&e.target.closest("button");if(!b||b.disabled)return;var r=b.getBoundingClientRect(),d=Math.max(r.width,r.height),s=document.createElement("span");s.className="ripple";s.style.width=s.style.height=d+"px";var cx=e.clientX&&e.clientY?e.clientX:r.left+r.width/2,cy=e.clientX&&e.clientY?e.clientY:r.top+r.height/2;s.style.left=(cx-r.left-d/2)+"px";s.style.top=(cy-r.top-d/2)+"px";b.appendChild(s);s.addEventListener("animationend",function(){s.remove()});});