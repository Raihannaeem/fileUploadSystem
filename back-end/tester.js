document.addEventListener("DOMContentLoaded", () => {

    const form = document.getElementById("uploadForm");
    const status = document.getElementById("status");

    form.addEventListener("submit", async (e) => {
        e.preventDefault();

        console.log("SUBMIT BLOCKED"); // <-- test this

        try {
            const formData = new FormData(form);

            const res = await fetch("http://localhost:3000/upload", {
                method: "POST",
                body: formData
            });

            const data = await res.json();

            if (res.ok) {
                status.textContent = data.body.message || "Upload successful";
                status.style.color = "green";
            }
            else {
                status.textContent = data.message || "Upload failed";
                status.style.color = "red";
            }
        }
        catch (err) {
            console.error(err);
            status.textContent = "An error occurred during upload";
            status.style.color = "red";
        }
    });

});
